// Generates public/status.json — the pipeline's heartbeat — plus shields.io endpoint badges in
// public/badges/. Runs in every scraping workflow right BEFORE notify_discord.mjs (it reads
// today's change logs for the add/remove counts; notify_discord then posts its own report).
//
// The status file is metadata only: per-list scrape freshness, totals and errors. It contains
// no film-level personal data (the personal lists appear with their scrape metadata, matching
// the lists_directory.json precedent).
//
// Usage: FAILED_LISTS="<space-separated slugs>" node generate_status.mjs

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { activeScrapeSet } from './build_recent_additions.mjs';
import { isIndexSource } from './build_film_index.mjs';
import { parseSeasonalJsonFiles } from './make_subsets.mjs';
import { DERIVED_EXCLUSIONS, normalizeSlug, writeIfChanged, utcToday } from './derived_products.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../');
const publicDir = path.join(rootDir, 'public');

/** Whole days between two YYYY-MM-DD dates (UTC); Infinity when `from` is missing or invalid. */
export function daysBetween(from, to) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(from || ''))) return Infinity;
    const a = Date.parse(`${from}T00:00:00Z`);
    const b = Date.parse(`${to}T00:00:00Z`);
    if (Number.isNaN(a) || Number.isNaN(b)) return Infinity;
    return Math.floor((b - a) / 86400000);
}

/** Badge color for the freshest-scrape age: green up to 2 days, yellow up to 7, red beyond. */
export function staleColor(daysOld) {
    if (daysOld <= 2) return 'green';
    if (daysOld <= 7) return 'yellow';
    return 'red';
}

/** One shields.io "endpoint" badge (https://shields.io/endpoint). */
export function makeBadge({ label, message, color }) {
    return { schemaVersion: 1, label, message, color, cacheSeconds: 3600 };
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const today = utcToday();
    const failedLists = (process.env.FAILED_LISTS || '').split(/\s+/).filter(Boolean);

    const registry = JSON.parse(fs.readFileSync(path.join(__dirname, 'official_lists.json'), 'utf8'));
    const lastScraped = JSON.parse(fs.readFileSync(path.join(__dirname, 'last_scraped.json'), 'utf8'));
    const yml = fs.existsSync(path.join(rootDir, '.github/workflows/update_lists.yml'))
        ? fs.readFileSync(path.join(rootDir, '.github/workflows/update_lists.yml'), 'utf8') : '';
    const localDaily = fs.readFileSync(path.join(__dirname, 'local_daily_lists.txt'), 'utf8')
        .split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const activeSet = activeScrapeSet({ ymlContent: yml, localDaily, today });
    const seasonalFiles = parseSeasonalJsonFiles(yml);

    // --- per-list rows (registry entries with an existing file, plus local-daily extras) ---
    const lists = {};
    const row = (jsonName, { name, category, trueSlug = null } = {}) => {
        const filePath = path.join(publicDir, jsonName);
        if (!fs.existsSync(filePath)) return;
        let data;
        try { data = JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch (e) { return; }
        const meta = lastScraped[jsonName];
        const status = seasonalFiles.has(jsonName) ? 'seasonal' : (activeSet.has(jsonName) ? 'daily' : 'archived');
        lists[jsonName] = {
            status,
            category: category || 'Other Daily Lists',
            total: Array.isArray(data) ? data.length : 0,
            lastScraped: (meta && typeof meta === 'object' ? meta.last_scraped : meta) || null,
            lastUpdated: (meta && typeof meta === 'object' ? (meta.last_updated || meta.last_scraped) : meta) || null,
            unresolvedIds: Array.isArray(data) ? data.filter(m => !m.id || m.id === 0).length : 0,
            error: (trueSlug && failedLists.includes(trueSlug)) ? 'scrape failed; kept previous data' : null
        };
    };
    for (const entry of registry) {
        if (!entry.jsonName || entry.trueSlug === 'tag') continue;
        row(entry.jsonName, { name: entry.name, category: entry.category, trueSlug: entry.trueSlug });
    }
    // local daily lists that are not in the registry (e.g. popular-this-week.json)
    for (const jsonName of localDaily) {
        if (!Object.prototype.hasOwnProperty.call(lists, jsonName)) row(jsonName);
    }

    // --- counts over the non-personal root lists ---
    let uniqueFilms = 0;
    let totalEntries = 0;
    let unresolvedIds = 0;
    const seenSlugs = new Set();
    for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
        if (!entry.isFile() || !isIndexSource(entry.name)) continue;
        let data;
        try { data = JSON.parse(fs.readFileSync(path.join(publicDir, entry.name), 'utf8')); } catch (e) { continue; }
        if (!Array.isArray(data)) continue;
        totalEntries += data.length;
        for (const m of data) {
            if (!m.id || m.id === 0) unresolvedIds++;
            const slug = normalizeSlug(m.clean_title);
            if (slug) seenSlugs.add(slug);
        }
    }
    uniqueFilms = seenSlugs.size;

    // --- today's add/remove counts from the change logs ---
    let addedCount = 0;
    let removedCount = 0;
    const changesDir = path.join(publicDir, 'changes');
    if (fs.existsSync(changesDir)) {
        for (const file of fs.readdirSync(changesDir)) {
            if (!file.endsWith('.json')) continue;
            try {
                const log = JSON.parse(fs.readFileSync(path.join(changesDir, file), 'utf8'));
                for (const event of log.events || []) {
                    if (event.date === today && !event.init) {
                        addedCount += (event.added || []).length;
                        removedCount += (event.removed || []).length;
                    }
                }
            } catch (e) { /* one unreadable log must not break the heartbeat */ }
        }
    }

    // --- freshness of the actively scraped set (drives the last-run badge color) ---
    let maxStaleDays = 0;
    for (const jsonName of activeSet) {
        const meta = lists[jsonName] || {};
        maxStaleDays = Math.max(maxStaleDays, daysBetween(meta.lastScraped, today));
    }

    const workflowUrl = (process.env.GITHUB_RUN_ID && process.env.GITHUB_REPOSITORY)
        ? `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
        : null;

    const status = {
        schemaVersion: 1,
        generatedAt: new Date().toISOString(),
        lastRun: {
            date: today,
            status: failedLists.length > 0 ? 'partial' : 'success',
            workflowUrl,
            failedLists,
            scrapedCount: activeSet.size,
            addedCount,
            removedCount
        },
        counts: {
            registryEntries: registry.length,
            hostedLists: Object.keys(lists).length,
            dailySync: activeSet.size,
            uniqueFilms,
            totalEntries,
            unresolvedIds
        },
        lists
    };
    writeIfChanged(path.join(publicDir, 'status.json'), JSON.stringify(status, null, 2) + '\n');

    // --- shields.io endpoint badges ---
    const badges = {
        'last-run.json': makeBadge({ label: 'last sync', message: today, color: staleColor(maxStaleDays) }),
        'lists.json': makeBadge({ label: 'lists', message: `${status.counts.hostedLists} hosted`, color: 'blue' }),
        'daily-sync.json': makeBadge({ label: 'daily sync', message: `${activeSet.size} lists`, color: 'brightgreen' }),
        'films.json': makeBadge({ label: 'films', message: `${uniqueFilms.toLocaleString('en-US')} unique`, color: 'blue' })
    };
    for (const [file, badge] of Object.entries(badges)) {
        writeIfChanged(path.join(publicDir, 'badges', file), JSON.stringify(badge, null, 2) + '\n');
    }

    console.log(`status.json: ${status.counts.hostedLists} lists, ${activeSet.size} actively scraped, ${uniqueFilms.toLocaleString('en-US')} unique films, ${unresolvedIds} unresolved ids, last sync ${maxStaleDays === Infinity ? 'never' : maxStaleDays + ' day(s) old'} (${failedLists.length} failed).`);
}
