// Builds public/new-entries-this-week.json: every film that entered one of the actively scraped
// lists within the last 7 days and is still in it — a live "what is entering the lists right
// now" Radarr list. Pure local transform (reads public/changes/ and the current list files).
//
// The actively scraped set: the workflow's daily lines plus the local daily lists, plus seasonal
// lists currently in their active months (they are scraped daily in season). Manual-only lists
// are not included: their one-time bursts would flood the weekly digest.
//
// Usage: node build_recent_additions.mjs

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseDailyJsonFiles, parseSeasonalJsonFiles } from './make_subsets.mjs';
import { DERIVED_EXCLUSIONS, normalizeSlug, writeIfChanged, utcToday, daysAgo } from './derived_products.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');
const workflowPath = path.resolve(__dirname, '../../.github/workflows/update_lists.yml');

export const WINDOW_DAYS = 7;
export const MAX_ENTRIES = 500;

/** The set of list file names actively scraped on `today` (daily + local daily + in-season seasonal). */
export function activeScrapeSet({ ymlContent, localDaily, today }) {
    const set = new Set(parseDailyJsonFiles(ymlContent));
    for (const name of localDaily) set.add(name);
    const month = `${today.slice(5, 7)}`;
    if (fs.existsSync(workflowPath)) {
        for (const [json, months] of parseSeasonalJsonFiles(ymlContent)) {
            if (months.includes(month)) set.add(json);
        }
    }
    for (const excluded of DERIVED_EXCLUSIONS) set.delete(excluded);
    return set;
}

/**
 * Pure selection over pre-loaded data. `changeLogs`: { list -> events[] (any order) };
 * `currentLists`: { list -> film records[] }; `dailySet`: set of list file names.
 * Returns Radarr-ready entries, newest first_seen first, then by title.
 */
export function selectRecentAdditions({ today, changeLogs, currentLists, dailySet }) {
    const minDate = daysAgo(WINDOW_DAYS - 1, today); // inclusive 7-day window
    const byFilm = new Map(); // slug -> { slug, first_seen, lists: Set, record }

    for (const list of [...dailySet].sort()) {
        const events = changeLogs[list] || [];
        const current = currentLists[list] || [];
        const currentSlugs = new Map(current.map(m => [normalizeSlug(m.clean_title), m]));
        for (const event of events) {
            if (!event || event.init || !event.date || event.date < minDate || event.date > today) continue;
            for (const film of event.added || []) {
                if (!film.slug || !currentSlugs.has(film.slug)) continue; // churned back out within the week
                let entry = byFilm.get(film.slug);
                if (!entry) {
                    entry = { slug: film.slug, first_seen: event.date, lists: new Set(), record: null };
                    byFilm.set(film.slug, entry);
                }
                if (event.date < entry.first_seen) entry.first_seen = event.date;
                entry.lists.add(list);
                const record = currentSlugs.get(film.slug);
                if (!entry.record || (entry.record.id === 0 && record.id)) {
                    entry.record = record; // prefer a record with a resolved TMDb id
                }
            }
        }
    }

    return [...byFilm.values()]
        .sort((a, b) => (a.first_seen < b.first_seen ? 1 : a.first_seen > b.first_seen ? -1 : (a.record?.title || '').localeCompare(b.record?.title || '')))
        .slice(0, MAX_ENTRIES)
        .map(e => ({
            title: e.record.title,
            release_year: e.record.release_year || '',
            clean_title: e.record.clean_title,
            adult: false,
            id: parseInt(e.record.id, 10) || 0,
            ...(e.record.imdb_id ? { imdb_id: e.record.imdb_id } : {}),
            first_seen: e.first_seen,
            lists: [...e.lists].sort()
        }));
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const today = utcToday();
    const yml = fs.existsSync(workflowPath) ? fs.readFileSync(workflowPath, 'utf8') : '';
    const localDaily = fs.readFileSync(path.join(__dirname, 'local_daily_lists.txt'), 'utf8')
        .split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const dailySet = activeScrapeSet({ ymlContent: yml, localDaily, today });

    const changeLogs = {};
    const currentLists = {};
    const changesDir = path.join(publicDir, 'changes');
    for (const list of dailySet) {
        try { currentLists[list] = JSON.parse(fs.readFileSync(path.join(publicDir, list), 'utf8')); } catch (e) { continue; }
        const logPath = path.join(changesDir, list);
        if (!fs.existsSync(logPath)) continue;
        try { changeLogs[list] = JSON.parse(fs.readFileSync(logPath, 'utf8')).events || []; } catch (e) { console.warn(`Could not read change log of ${list}: ${e.message}`); }
    }

    const entries = selectRecentAdditions({ today, changeLogs, currentLists, dailySet });
    const written = writeIfChanged(path.join(publicDir, 'new-entries-this-week.json'), JSON.stringify(entries, null, 2) + '\n');
    console.log(`new-entries-this-week: ${entries.length} film(s) newly added across ${dailySet.size} actively scraped lists (${written ? 'written' : 'unchanged'}).`);
}
