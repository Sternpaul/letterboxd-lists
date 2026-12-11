// Finds official Letterboxd lists that are not in official_lists.json yet, adds them and scrapes them once.
//
// Source: the RSS feed of the official account (https://letterboxd.com/official/rss/), which lists the ~50 most
// recently created or updated official lists. Run daily, that catches every new list. (The lists index page itself is
// not reachable beyond page 1, and only pages the scraper fetches anyway are requested here: the feed, plus one
// normal list page per new list.)
//
// The monthly "Most Anticipated" leaderboards and "Top Films Report" lists are also looked up by their slug pattern
// with --backfill, to catch up on months that scrolled out of the feed.
//
// Usage: node discover_official_lists.mjs            (RSS feed)
//        node discover_official_lists.mjs --backfill (additionally every month of the current year by slug pattern)
//        node discover_official_lists.mjs --dry-run  (only report, change nothing)
//        node discover_official_lists.mjs --slug top-100-hong-kong-films [--slug ...]  (add specific official lists the
//        feed does not show, e.g. older ones that have never been added)

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';
import { fetchWithRetry } from './utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const officialListsPath = path.join(__dirname, 'official_lists.json');
const publicDir = path.resolve(__dirname, '../../public');
const workflowPath = path.resolve(__dirname, '../../.github/workflows/update_lists.yml');

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const KINDS = [
    {
        category: 'Most Anticipated Leaderboard',
        name: (month, year) => `${year} ${month} (Most Anticipated)`,
        slugs: (month, year) => ['', '-1', '-2', '-of'].map(s => `${month.toLowerCase()}-leaderboard-most-anticipated-movies${s}`),
        // the list title tells the year (slugs get "-1" when an older list used the plain one)
        matchesTitle: (title, month, year) => title.includes(`${month} Leaderboard: Most Anticipated Movies of ${year}`)
    },
    {
        category: 'Top Films Report',
        name: (month, year) => `${year} ${month}`,
        slugs: (month, year) => ['-of-the-year', '-of-the', '-of-the-year-1'].map(s => `${month.toLowerCase()}-report-${year}-top-25-films${s}`),
        matchesTitle: (title, month, year) => title.includes(`${month} Report ${year}`)
    }
];

/** [{ month: 'December', year: 2026 }] for the months worth checking. */
export function monthsToCheck(now, backfill = false) {
    const out = [];
    if (backfill) {
        for (let m = 0; m <= now.getMonth(); m++) out.push({ month: MONTHS[m], year: now.getFullYear() });
        return out;
    }
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    out.push({ month: MONTHS[prev.getMonth()], year: prev.getFullYear() });
    out.push({ month: MONTHS[now.getMonth()], year: now.getFullYear() });
    return out;
}

/** What to look up: every (kind, month) whose list name is not in official_lists.json yet. */
export function planLookups(now, existingNames, backfill = false) {
    const known = new Set(existingNames);
    const lookups = [];
    for (const kind of KINDS) {
        for (const { month, year } of monthsToCheck(now, backfill)) {
            if (!known.has(kind.name(month, year))) lookups.push({ kind, month, year });
        }
    }
    return lookups;
}

const RSS_URL = 'https://letterboxd.com/official/rss/';
const UNSORTED_CATEGORY = 'New Official Lists'; // for lists we cannot classify; move them to a category in official_lists.json

/** [{ title, slug }] from the official RSS feed (slug like "official/list/top-50-catalan-films/"). */
export function parseOfficialRss(xml) {
    const $ = cheerio.load(xml, { xmlMode: true });
    const items = [];
    $('item').each((i, el) => {
        const title = $(el).children('title').text().trim();
        const link = $(el).children('link').text().trim();
        const match = link.match(/letterboxd\.com\/(official\/list\/[^/]+\/)/);
        if (title && match) items.push({ title, slug: match[1] });
    });
    return items;
}

/** Picks a category and the display name for a newly found list from its title. */
export function classifyList(title) {
    const leaderboard = title.match(/^(\w+) Leaderboard: Most Anticipated Movies of (\d{4})/);
    if (leaderboard) return { category: 'Most Anticipated Leaderboard', name: `${leaderboard[2]} ${leaderboard[1]} (Most Anticipated)` };
    const report = title.match(/^(\w+) Report (\d{4}): Top 25/);
    if (report) return { category: 'Top Films Report', name: `${report[2]} ${report[1]}` };
    const halloween = title.match(/^Top 1,?000 Horror Films on Halloween (\d{4})/);
    if (halloween) return { category: 'Archived Lists', name: `Top Horror Films on Halloween ${halloween[1]}` };
    // "2025 Highest Rated Films" / "2025 Highest Rated Horror Films": the yearly year-in-review roundups
    const yearEnd = title.match(/^(\d{4}) Highest Rated /);
    if (yearEnd) return { category: 'Year in Review', name: title };
    if (/\bFilms of the (1[89]|20)\d0s\b/.test(title)) return { category: 'By Decade', name: title };
    // "Top 250 Swedish Films": a single nationality word (-ish, -ese, -ian, -an, -ch, -ic, -i) is a country list
    const country = title.match(/^Top \d+ ([A-Z][a-z]+) Films$/);
    if (country && /(ish|ese|ian|an|ch|ic|i)$/.test(country[1])) return { category: 'By Country & Region', name: title };
    return { category: UNSORTED_CATEGORY, name: title };
}

/**
 * Letterboxd sometimes renames or upgrades a list in place (Top 100 Swedish Films -> Top 250 Swedish Films): the slug
 * changes but the boxd.it short link stays the same. Returns the index of the existing entry the new one replaces, or -1.
 */
export function findRenamedEntry(entry, lists) {
    if (!entry.shortUrl) return -1;
    return lists.findIndex(l => l.shortUrl === entry.shortUrl && l.trueSlug !== entry.trueSlug);
}

/** Puts new entries into the list: a renamed list replaces its old entry (keeping the old file name via "replaces"). */
export function mergeEntries(lists, found) {
    const merged = [...lists];
    const renamed = [];
    for (const entry of found) {
        const index = findRenamedEntry(entry, merged);
        if (index === -1) {
            merged.push(entry);
        } else {
            const old = merged[index];
            merged[index] = { ...entry, category: old.category, replaces: old.replaces || old.jsonName };
            renamed.push({ from: old.name, to: entry.name });
        }
    }
    return { merged, renamed };
}

/** Feed items whose list is not in official_lists.json yet. */
export function findNewItems(items, knownSlugs) {
    const known = new Set(knownSlugs);
    return items.filter(item => !known.has(item.slug));
}

async function entryFromSlug(slug, title) {
    const { data } = await fetchWithRetry(`https://letterboxd.com/${slug}`, {}, 2);
    const $ = cheerio.load(data);
    title = title || ($('meta[property="og:title"]').attr('content') || '').trim();
    if (!title) throw new Error('list page has no title');
    const { category, name } = classifyList(title);
    return {
        category,
        name,
        shortUrl: $('[data-list-boxdit-url]').first().attr('data-list-boxdit-url') || '',
        trueUrl: `https://letterboxd.com/${slug}`,
        trueSlug: slug,
        jsonName: `${slug.split('/').filter(Boolean).pop()}.json`
    };
}

/**
 * Turns a --slug argument into a scrape slug. Accepts an official list name ("top-100-hong-kong-films"),
 * a full slug ("official/list/top-100-hong-kong-films/") and community lists ("gubarenko/list/the-bfi-100-british-films/"
 * or a whole letterboxd.com URL) alike.
 */
export function normalizeWantedSlug(w) {
    const cleaned = String(w).replace(/^https?:\/\/([a-z0-9-]+\.)*letterboxd\.com\//i, '').replace(/^\/+|\/+$/g, '');
    return cleaned.includes('/list/') ? `${cleaned}/` : `official/list/${cleaned}/`;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function tryFindList({ kind, month, year }) {
    for (const slug of kind.slugs(month, year)) {
        try {
            const { data } = await fetchWithRetry(`https://letterboxd.com/official/list/${slug}/`, {}, 1);
            const $ = cheerio.load(data);
            const title = $('meta[property="og:title"]').attr('content') || $('title').text();
            if (kind.matchesTitle(title, month, year)) {
                return {
                    category: kind.category,
                    name: kind.name(month, year),
                    shortUrl: $('[data-list-boxdit-url]').first().attr('data-list-boxdit-url') || '',
                    trueUrl: `https://letterboxd.com/official/list/${slug}/`,
                    trueSlug: `official/list/${slug}/`,
                    jsonName: `${slug}.json`
                };
            }
        } catch (e) {
            // 404 = this slug does not exist (yet); anything else is treated the same, we simply try again tomorrow
        }
        await sleep(1500);
    }
    return null;
}

function scrape(entry) {
    return new Promise((resolve) => {
        const proc = spawn('node', ['fetch_list.mjs', entry.trueSlug, path.join(publicDir, entry.jsonName)], { cwd: __dirname, stdio: 'inherit' });
        proc.on('close', code => resolve(code === 0));
        proc.on('error', () => resolve(false));
    });
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const backfill = process.argv.includes('--backfill');
    const dryRun = process.argv.includes('--dry-run');
    const raw = fs.readFileSync(officialListsPath, 'utf8');
    const lists = JSON.parse(raw);
    const found = [];

    // 1. everything new in the official RSS feed
    try {
        const { data } = await fetchWithRetry(RSS_URL, {}, 2);
        const items = parseOfficialRss(String(data));
        if (items.length === 0) throw new Error('feed contained no lists');
        const fresh = findNewItems(items, lists.map(l => l.trueSlug));
        console.log(`Official feed: ${items.length} lists, ${fresh.length} new.`);
        for (const item of fresh) {
            try {
                const entry = await entryFromSlug(item.slug, item.title);
                console.log(`  found: [${entry.category}] ${entry.name} -> ${entry.trueSlug}`);
                found.push(entry);
            } catch (e) {
                console.log(`  could not read ${item.slug}: ${e.message}`);
            }
            await sleep(1500);
        }
    } catch (e) {
        console.log(`Could not read the official feed (${e.message}); nothing discovered this time.`);
    }

    // 1b. lists named on the command line (official list names and community slugs alike)
    const wanted = process.argv.flatMap((arg, i) => (arg === '--slug' && process.argv[i + 1] ? [process.argv[i + 1]] : []));
    for (const w of wanted) {
        const slug = normalizeWantedSlug(w);
        if ([...lists, ...found].some(l => l.trueSlug === slug)) { console.log(`  already known: ${slug}`); continue; }
        try {
            const entry = await entryFromSlug(slug);
            console.log(`  found: [${entry.category}] ${entry.name} -> ${entry.trueSlug}`);
            found.push(entry);
        } catch (e) {
            console.log(`  could not read ${slug}: ${e.message}`);
        }
    }

    // 2. optional catch-up by slug pattern for the monthly lists
    if (backfill) {
        const have = [...lists, ...found].map(l => l.name);
        const lookups = planLookups(new Date(), have, true);
        console.log(`Backfill: looking up ${lookups.length} monthly list(s) by slug pattern...`);
        for (const lookup of lookups) {
            const entry = await tryFindList(lookup);
            if (entry && ![...lists, ...found].some(l => l.trueSlug === entry.trueSlug)) {
                console.log(`  found: [${entry.category}] ${entry.name} -> ${entry.trueSlug}`);
                found.push(entry);
            }
        }
    }

    if (found.length === 0) {
        console.log('Nothing new.');
    } else if (dryRun) {
        console.log(`Dry run: ${found.length} new list(s) not saved.`);
    } else {
        const newline = raw.includes('\r\n') ? '\r\n' : '\n';
        const { merged, renamed } = mergeEntries(lists, found);
        fs.writeFileSync(officialListsPath, JSON.stringify(merged, null, 2).replace(/\n/g, newline));
        console.log(`Added ${found.length} list(s) to official_lists.json, scraping them once...`);
        for (const r of renamed) console.log(`  renamed list: "${r.from}" is now "${r.to}" (the old file name stays as a copy)`);
        const workflow = fs.existsSync(workflowPath) ? fs.readFileSync(workflowPath, 'utf8') : '';
        for (const r of renamed) {
            const oldSlug = lists.find(l => l.name === r.from)?.trueSlug;
            if (oldSlug && workflow.includes(oldSlug)) console.log(`::warning::update_lists.yml still scrapes the old address ${oldSlug}; point it at the new list.`);
        }
        for (const entry of found) {
            const ok = await scrape(entry);
            if (!ok) console.log(`  could not scrape ${entry.name} now; a manual scrape will pick it up.`);
        }
    }
}
