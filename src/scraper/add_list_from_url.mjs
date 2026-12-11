// Validates a Letterboxd list URL (from a "List Request" issue), registers the list and
// reports what to scrape. Used by the list_request workflow; safe to run by hand.
//
// Exit codes:  0 ok   2 not a Letterboxd list URL   3 film-browser slug (CI cannot scrape)
//              4 page not reachable / not a list / empty   5 already tracked   7 too large (>5000 films)
//
// On success (exit 0): appends the entry to official_lists.json, inserts a scrape_list line
// into update_lists.yml when --schedule daily, and writes { slug, jsonName, name, schedule,
// entry } to the --json output file for the workflow to consume. --dry-run validates only.
//
// Usage: node add_list_from_url.mjs <url> [--schedule daily|manual] [--category "..."] [--json out.json] [--dry-run]

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';
import axios from 'axios';
import { fetchWithRetry } from './utils.mjs';
import { isFilmBrowserSlug, extractPostersFromHtml } from './fetch_list.mjs';
import { normalizeWantedSlug, classifyList } from './discover_official_lists.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const officialListsPath = path.join(__dirname, 'official_lists.json');
const workflowPath = path.resolve(__dirname, '../../.github/workflows/update_lists.yml');

export const MAX_LIST_FILMS = 5000;
export const DEFAULT_CATEGORY = 'Community Requests';

const LIST_URL = /^https?:\/\/([a-z0-9-]+\.)*letterboxd\.com\/(official\/)?([a-z0-9_.-]+\/)?list\/[a-z0-9-]+\/?/i;
const SHORT_URL = /^https?:\/\/boxd\.it\/[a-z0-9]+/i;

/** Resolves boxd.it short links to their letterboxd.com list URL. */
export async function resolveUrl(url) {
    if (!SHORT_URL.test(url)) return url;
    try {
        const res = await axios.get(url, { maxRedirects: 5, timeout: 20000 });
        const finalUrl = res.request?.res?.responseUrl || res.config?.url;
        return LIST_URL.test(finalUrl || '') ? finalUrl : null;
    } catch (e) {
        return null;
    }
}

/** Rough size of a list from its pagination: the highest /page/N/ link x 100 films per page. */
export function estimateFilmCount(html) {
    let maxPage = 1;
    for (const m of String(html).matchAll(/\/page\/(\d+)/g)) {
        maxPage = Math.max(maxPage, parseInt(m[1], 10) || 1);
    }
    return maxPage * 100;
}

/**
 * Inserts `scrape_list <slug> ../../public/<jsonName>` after the LAST scrape_list line of the
 * workflow (so it sits inside the daily block), preserving the file's line endings.
 * Idempotent: returns the input unchanged when the slug is already scraped.
 */
export function insertScrapeLine(ymlContent, slug, jsonName) {
    if (ymlContent.includes(`scrape_list ${slug} `)) return ymlContent;
    const nl = ymlContent.includes('\r\n') ? '\r\n' : '\n';
    const lines = ymlContent.split(nl);
    let last = -1;
    for (let i = 0; i < lines.length; i++) {
        if (/^\s*scrape_list /.test(lines[i])) last = i;
    }
    if (last === -1) return ymlContent;
    const anchor = lines[last].match(/^(\s*)/)[1];
    lines.splice(last + 1, 0, `${anchor}scrape_list ${slug} ../../public/${jsonName}`);
    return lines.join(nl);
}

const fail = (code, message) => { console.error(`add_list_from_url: ${message}`); process.exit(code); };

async function main() {
    const args = process.argv.slice(2);
    const url = args[0];
    if (!url) fail(2, 'no URL given');

    let schedule = 'daily';
    let category;
    let jsonOut = null;
    let dryRun = false;
    for (let i = 1; i < args.length; i++) {
        if (args[i] === '--schedule' && args[i + 1]) schedule = args[++i] === 'manual' ? 'manual' : 'daily';
        else if (args[i] === '--category' && args[i + 1]) category = args[++i];
        else if (args[i] === '--json' && args[i + 1]) jsonOut = args[++i];
        else if (args[i] === '--dry-run') dryRun = true;
    }

    const resolved = await resolveUrl(url);
    if (!resolved) fail(2, `"${url}" is not a Letterboxd list URL`);
    // film-browser check first: films/ URLs must fail with the specific reason, not "not a list"
    const pathPart = resolved.replace(/^https?:\/\/([a-z0-9-]+\.)*letterboxd\.com\//i, '').replace(/\/+$/, '');
    if (isFilmBrowserSlug(pathPart)) fail(3, 'film-browser slugs are Cloudflare-blocked on CI and cannot be added');
    if (!LIST_URL.test(resolved)) fail(2, `"${resolved}" is not a Letterboxd list URL`);

    const slug = normalizeWantedSlug(pathPart);
    if (!slug.includes('/list/')) fail(2, `"${resolved}" does not point at a list`);

    const lists = JSON.parse(fs.readFileSync(officialListsPath, 'utf8'));
    if (lists.some(l => l.trueSlug === slug)) fail(5, `${slug} is already tracked`);

    let data;
    try {
        ({ data } = await fetchWithRetry(`https://letterboxd.com/${slug}`, {}, 2));
    } catch (e) {
        fail(4, `could not fetch the list page: ${e.message}`);
    }
    const $ = cheerio.load(data);
    const title = ($('meta[property="og:title"]').attr('content') || $('title').text() || '').trim();
    const shortUrl = $('[data-list-boxdit-url]').first().attr('data-list-boxdit-url') || '';
    if (!title) fail(4, 'the page has no title — not a list?');

    const { posters } = extractPostersFromHtml(data);
    if (posters.length === 0) fail(4, 'the list page has no films (empty or private list?)');
    if (estimateFilmCount(data) > MAX_LIST_FILMS) fail(7, `the list looks larger than ${MAX_LIST_FILMS} films`);

    const isOfficial = slug.startsWith('official/list/');
    const classified = isOfficial
        ? classifyList(title)
        : { category: category || DEFAULT_CATEGORY, name: title };
    const entry = {
        category: classified.category,
        name: classified.name,
        shortUrl,
        trueUrl: `https://letterboxd.com/${slug}`,
        trueSlug: slug,
        jsonName: `${slug.split('/').filter(Boolean).pop()}.json`
    };

    if (jsonOut) {
        fs.writeFileSync(jsonOut, JSON.stringify({ slug, jsonName: entry.jsonName, name: entry.name, schedule, entry }, null, 2));
    }
    if (dryRun) {
        console.log(`Dry run OK: [${entry.category}] ${entry.name} -> ${entry.jsonName} (${posters.length}+ films, ${schedule}).`);
        return;
    }

    // register: official_lists.json keeps its newline style
    const raw = fs.readFileSync(officialListsPath, 'utf8');
    const newline = raw.includes('\r\n') ? '\r\n' : '\n';
    const merged = JSON.parse(raw);
    merged.push(entry);
    fs.writeFileSync(officialListsPath, JSON.stringify(merged, null, 2).replace(/\n/g, newline));

    if (schedule === 'daily' && fs.existsSync(workflowPath)) {
        const yml = fs.readFileSync(workflowPath, 'utf8');
        const withLine = insertScrapeLine(yml, slug, entry.jsonName);
        if (withLine !== yml) fs.writeFileSync(workflowPath, withLine);
    }
    console.log(`Registered: [${entry.category}] ${entry.name} -> public/${entry.jsonName} (${schedule}).`);
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    main().catch(e => fail(4, e.message));
}
