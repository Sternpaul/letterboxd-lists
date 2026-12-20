// Derives smaller versions of every list in the repo (daily and manually scraped).
//
// The full lists are scraped from Letterboxd as usual; the smaller versions are cut from the saved
// file, so they cost no extra requests:
//   Top 50 -> 25, Top 100 -> 50 and 25, Top 250 -> 125, 60 and 30, Top 500 -> 250, 125 and 60.
//
// Two kinds, depending on whether the list's order means "best first":
//   top    ranked lists: the first N films, same order.   public/top-<size>/<name>-top<size>.json
//   sample the lists in UNRANKED_SOURCES (chronological, alphabetical, curated): a stable pseudo-random
//          sample of N films, kept in list order.          public/sample-<size>/<name>-sample<size>.json
// A few top outputs keep an older path (LEGACY_OUTPUTS) so existing Radarr URLs keep working.
//
// Usage: node make_subsets.mjs

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../');
const defaultPublicDir = path.join(rootDir, 'public');
const defaultWorkflowPath = path.join(rootDir, '.github/workflows/update_lists.yml');
const defaultOfficialListsPath = path.join(__dirname, 'official_lists.json');

// Lists that get no smaller versions at all (not a list of films in a meaningful order, e.g. a personal watchlist).
const EXCLUDED_SOURCES = new Set(['sternpaul-watchlist.json']);

// Lists whose order is NOT "best first" (chronological, alphabetical, spine number or curated by a person).
// A "top N" cut of these would be an arbitrary slice, so they get stable samples instead. Every other list is
// treated as ranked. Add a source file name here when a new list turns out to be unranked.
const UNRANKED_SOURCES = new Set([
    // chronological / award lists
    '1001-movies-you-must-see-before-you-die.json',
    'edgar-wrights-1000-favorite-movies.json',
    'oscar-winning-films-best-picture.json',
    'every-oscar-winning-movie-in-all-categories.json',
    'cannes-palme-dor-winners.json',
    'tiff-peoples-choice-award-winners.json',
    'sundance-us-dramatic-competition-winners.json',
    'berlin-golden-bear-winners.json',
    'venice-golden-lion-winners.json',
    // alphabetical / spine order
    'roger-eberts-great-movies-list.json',
    'criterion.json',
    // curated by a person
    'movies-everyone-should-watch-at-least-once.json',
    'for-when-you-want-to-feel-something.json',
    'youre-not-the-same-person-once-the-film-has.json',
    'classic-movies-for-beginners.json',
    'psychosexual-dramas-nihilistic-fever-dreams.json',
    'comfort-movies.json',
    'what-is-reality.json',
    'anxiety-inducing-cinema.json',
    'definitely-there-was-love-oh-but-the-circumstances.json',
    'the-life-of-the-mind.json',
    'sigma-movies.json'
]);

// Existing URLs that must stay where they are: source file -> { size: output path relative to public/ } (top only).
// More are added from official_lists.json: an entry with "replaces": "top-100-x.json" (a list that Letterboxd renamed or
// upgraded, e.g. Top 100 Swedish -> Top 250 Swedish) keeps the old file name alive as the first 100 films of the new list.
const LEGACY_OUTPUTS = {
    'top-100-french-films.json': { 50: 'top-100-french-films-top50.json' },
    'top-100-anime-films.json': { 50: 'top-100-anime-films-top50.json' }
};

const MIN_SOURCE_SIZE = 50;  // only lists that nominally hold at least this many films get smaller versions
const QUARTER_MIN_SOURCE_SIZE = 100; // a quarter of a smaller list would be too short to be useful
const EIGHTH_MIN_SOURCE_SIZE = 250;  // from here on a third, even smaller version (an eighth) is made
const MIN_SUBSET_SIZE = 10;

/**
 * JSON files scraped daily by the workflow (a scrape_list / node fetch_list.mjs line each).
 * Shared by the directory generator and the manual scraper so they agree on what is "daily".
 * Seasonal lines (seasonal_scrape_list) are NOT daily: they are only scraped in their active months.
 */
export function parseDailyJsonFiles(ymlContent) {
    const files = new Set();
    // Line by line so seasonal lines can be skipped: the regex alone would also match the
    // "scrape_list" inside "seasonal_scrape_list".
    for (const line of ymlContent.split(/\r?\n/)) {
        if (line.includes('seasonal_scrape_list')) continue;
        for (const match of line.matchAll(/(?:node fetch_list\.mjs|scrape_list).*? \.\.\/\.\.\/public\/(.*?\.json)/g)) {
            files.add(match[1]);
        }
    }
    return files;
}

/**
 * Seasonal lines of the workflow: jsonName -> active UTC months (zero-padded), e.g.
 * { 'christmas-films-ranked.json': ['11', '12'] }. Scraped daily only in those months;
 * the rest of the year the list keeps its last JSON (shown as "Seasonal 📦" in the directory).
 */
export function parseSeasonalJsonFiles(ymlContent) {
    const files = new Map();
    for (const match of ymlContent.matchAll(/seasonal_scrape_list "?([\d ]+)"? .*? \.\.\/\.\.\/public\/(.*?\.json)/g)) {
        files.set(match[2], match[1].trim().split(/\s+/));
    }
    return files;
}

/** LEGACY_OUTPUTS plus the "replaces" entries of official_lists.json. */
export function buildLegacyOutputs(officialLists = []) {
    const legacy = {};
    for (const [source, sizes] of Object.entries(LEGACY_OUTPUTS)) legacy[source] = { ...sizes };
    for (const list of officialLists) {
        if (!list.replaces || !list.jsonName || list.replaces === list.jsonName) continue;
        const size = parseInt((list.replaces.match(/^top-(\d+)-/) || [])[1], 10);
        if (size > 0) legacy[list.jsonName] = { ...legacy[list.jsonName], [size]: list.replaces };
    }
    return legacy;
}

/**
 * Every list that gets smaller versions: the daily lists from the workflow plus every list in
 * official_lists.json (this includes the manually scraped, "not actively scraped" ones).
 */
export function getSubsetSources(ymlContent, officialLists = []) {
    const sources = new Set(parseDailyJsonFiles(ymlContent));
    for (const list of officialLists) {
        if (list.jsonName && list.trueSlug !== 'tag') sources.add(list.jsonName);
    }
    return sources;
}

const NAMED_SIZES = [50, 100, 250, 500, 1000];
const COUNT_TIERS = [50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000];

/**
 * The "nominal" size of a list, which drives the sizes (and file names) of its smaller versions:
 *  1. the N in "top-N-..." file names,
 *  2. a clean size mentioned in the name ("empire-500-greatest...", "the-bfi-100-..."),
 *  3. otherwise the largest clean tier that fits its film count (so 1107 films -> 1000).
 * Snapping to tiers keeps the output file names stable when a list gains or loses a few films.
 */
export function nominalSize(fileName, count) {
    const prefix = fileName.match(/^top-(\d+)-/);
    if (prefix) return parseInt(prefix[1], 10);
    for (const m of fileName.replace(/\.json$/, '').matchAll(/(?:^|-)(\d+)(?=-|$)/g)) {
        const n = parseInt(m[1], 10);
        if (NAMED_SIZES.includes(n) && count >= n * 0.9) return n;
    }
    let tier = 0;
    for (const t of COUNT_TIERS) if (count >= t) tier = t;
    return tier;
}

/**
 * Sizes of the smaller versions: a half, from 100 films up a quarter, and from 250 films up an eighth
 * (the quarter and eighth are rounded down to a multiple of 5, so 250 -> 125, 60, 30).
 */
export function subsetSizes(nominal) {
    if (!(nominal >= MIN_SOURCE_SIZE)) return [];
    const sizes = [Math.floor(nominal / 2)];
    if (nominal >= QUARTER_MIN_SOURCE_SIZE) sizes.push(Math.floor(nominal / 4 / 5) * 5);
    if (nominal >= EIGHTH_MIN_SOURCE_SIZE) sizes.push(Math.floor(nominal / 8 / 5) * 5);
    return [...new Set(sizes)].filter(s => s >= MIN_SUBSET_SIZE && s < nominal);
}

/** 'sample' for the hardcoded unranked lists, 'top' (first N films) for everything else. */
export function subsetKind(source) {
    return UNRANKED_SOURCES.has(source) ? 'sample' : 'top';
}

/** Whether a list's order means "best first": false for the unranked lists and the excluded ones (e.g. a watchlist). */
export function isRanked(source) {
    return !UNRANKED_SOURCES.has(source) && !EXCLUDED_SOURCES.has(source);
}

/**
 * A stable pseudo-random sample: the N films with the smallest hash of their slug, returned in list order.
 * The same films are picked every day until the list itself changes (and a sample of 25 is always part of
 * the sample of 50), so Radarr and the repository do not churn.
 */
export function selectSample(entries, size) {
    const keyOf = (e) => String(e.clean_title || e.title);
    const hashed = entries.map((entry, index) => ({
        index,
        hash: crypto.createHash('sha1').update(keyOf(entry)).digest('hex')
    }));
    hashed.sort((a, b) => (a.hash < b.hash ? -1 : a.hash > b.hash ? 1 : a.index - b.index));
    return hashed
        .slice(0, size)
        .map(h => h.index)
        .sort((a, b) => a - b)
        .map(i => entries[i]);
}

export function subsetOutputPath(sourceFile, size, kind = 'top', legacyOutputs = LEGACY_OUTPUTS) {
    if (kind === 'top') {
        const legacy = legacyOutputs[sourceFile]?.[size];
        if (legacy) return legacy;
    }
    return `${kind}-${size}/${sourceFile.replace(/\.json$/, '')}-${kind}${size}.json`;
}

/**
 * Works out which smaller versions to create from the source lists that exist in publicDir.
 * Returns [{ source, size, kind, output, sourceCount }] (output is relative to publicDir, with / separators).
 */
export function planSubsets({ publicDir = defaultPublicDir, sourceFiles, legacyOutputs = LEGACY_OUTPUTS }) {
    const plan = [];
    for (const source of sourceFiles) {
        if (EXCLUDED_SOURCES.has(source)) continue;
        const sourcePath = path.join(publicDir, source);
        if (!fs.existsSync(sourcePath)) continue;

        let data;
        try {
            data = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
            if (!Array.isArray(data)) continue;
        } catch (e) {
            continue;
        }
        const count = data.length;
        const kind = subsetKind(source);

        const sizes = new Set(subsetSizes(nominalSize(source, count)));
        if (kind === 'top') for (const size of Object.keys(legacyOutputs[source] || {})) sizes.add(Number(size));
        for (const size of [...sizes].sort((a, b) => b - a)) {
            if (size > count) continue;
            plan.push({ source, size, kind, output: subsetOutputPath(source, size, kind, legacyOutputs), sourceCount: count });
        }
    }
    return plan;
}

/** Writes the planned files (only when the content changed). Returns the number written. */
export function writeSubsets({ publicDir = defaultPublicDir, plan }) {
    let written = 0;
    const sources = new Map();
    for (const { source, size, kind, output } of plan) {
        if (!sources.has(source)) sources.set(source, JSON.parse(fs.readFileSync(path.join(publicDir, source), 'utf8')));
        const entries = sources.get(source);
        const subset = kind === 'sample' ? selectSample(entries, size) : entries.slice(0, size);
        const content = JSON.stringify(subset, null, 2);

        const outPath = path.join(publicDir, output);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        const existing = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : null;
        if (existing === null || existing.replace(/\r\n/g, '\n').trim() !== content) {
            fs.writeFileSync(outPath, content);
            written++;
        }
    }
    return written;
}

/**
 * Deletes generated files in the top-<size>/ and sample-<size>/ folders that are no longer planned
 * (e.g. the "top" versions of a list that turned out to be unranked). Only touches those folders.
 * Returns the number of files removed.
 */
export function pruneStale({ publicDir = defaultPublicDir, plan }) {
    const keep = new Set(plan.map(p => p.output));
    let removed = 0;
    for (const dir of fs.readdirSync(publicDir, { withFileTypes: true })) {
        if (!dir.isDirectory() || !/^(top|sample)-\d+$/.test(dir.name)) continue;
        const full = path.join(publicDir, dir.name);
        for (const file of fs.readdirSync(full)) {
            if (!/-(top|sample)\d+\.json$/.test(file)) continue;
            if (!keep.has(`${dir.name}/${file}`)) {
                fs.unlinkSync(path.join(full, file));
                removed++;
            }
        }
        if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
    }
    return removed;
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const yml = fs.existsSync(defaultWorkflowPath) ? fs.readFileSync(defaultWorkflowPath, 'utf8') : '';
    const official = fs.existsSync(defaultOfficialListsPath) ? JSON.parse(fs.readFileSync(defaultOfficialListsPath, 'utf8')) : [];
    const plan = planSubsets({ sourceFiles: getSubsetSources(yml, official), legacyOutputs: buildLegacyOutputs(official) });
    const written = writeSubsets({ plan });
    const removed = plan.length > 0 ? pruneStale({ plan }) : 0; // never prune when nothing could be planned
    const tops = plan.filter(p => p.kind === 'top').length;
    console.log(`Subsets: ${tops} top + ${plan.length - tops} sample versions of ${new Set(plan.map(p => p.source)).size} lists (${written} written or updated, ${removed} stale removed).`);
}
