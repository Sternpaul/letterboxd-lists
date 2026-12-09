// Derives smaller versions (a half and a quarter) of the ranked daily lists.
//
// The full lists are scraped from Letterboxd as usual; the smaller versions are just the first N
// entries of the saved file, so they cost no extra requests and always keep the list order:
//   Top 100 -> 50 and 25, Top 500 -> 250 and 125, Top 250 -> 125 and 60, Top 50 -> 25 (half only).
//
// Output: public/top-<size>/<source-name>-top<size>.json
// A few outputs keep an older path (LEGACY_OUTPUTS) so existing Radarr URLs keep working.
//
// Usage: node make_subsets.mjs

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../');
const defaultPublicDir = path.join(rootDir, 'public');
const defaultWorkflowPath = path.join(rootDir, '.github/workflows/update_lists.yml');

// Daily lists that are not ranked "top N" lists, so halving them makes no sense.
const EXCLUDED_SOURCES = new Set(['sternpaul-watchlist.json']);

// Existing URLs that must stay where they are: source file -> { size: output path relative to public/ }
const LEGACY_OUTPUTS = {
    'top-100-french-films.json': { 50: 'top-100-french-films-top50.json' },
    'top-100-anime-films.json': { 50: 'top-100-anime-films-top50.json' }
};

const MIN_SOURCE_SIZE = 50;  // only lists that nominally hold at least this many films get smaller versions
const QUARTER_MIN_SOURCE_SIZE = 100; // a quarter of a smaller list would be too short to be useful
const MIN_SUBSET_SIZE = 10;

/**
 * JSON files scraped daily by the workflow (a scrape_list / node fetch_list.mjs line each).
 * Shared by the directory generator and the manual scraper so they agree on what is "daily".
 */
export function parseDailyJsonFiles(ymlContent) {
    const files = new Set();
    for (const match of ymlContent.matchAll(/(?:node fetch_list\.mjs|scrape_list).*? \.\.\/\.\.\/public\/(.*?\.json)/g)) {
        files.add(match[1]);
    }
    return files;
}

/** The "nominal" size of a list: the N in "top-N-...", otherwise its film count rounded down to 5. */
export function nominalSize(fileName, count) {
    const match = fileName.match(/^top-(\d+)-/);
    if (match) return parseInt(match[1], 10);
    return Math.floor(count / 5) * 5;
}

/** Sizes of the smaller versions: half, and (from 100 films up) a quarter rounded down to a multiple of 5. */
export function subsetSizes(nominal) {
    if (!(nominal >= MIN_SOURCE_SIZE)) return [];
    const sizes = [Math.floor(nominal / 2)];
    if (nominal >= QUARTER_MIN_SOURCE_SIZE) sizes.push(Math.floor(nominal / 4 / 5) * 5);
    return [...new Set(sizes)].filter(s => s >= MIN_SUBSET_SIZE && s < nominal);
}

export function subsetOutputPath(sourceFile, size) {
    const legacy = LEGACY_OUTPUTS[sourceFile]?.[size];
    if (legacy) return legacy;
    return `top-${size}/${sourceFile.replace(/\.json$/, '')}-top${size}.json`;
}

/**
 * Works out which smaller versions to create from the daily lists that exist in publicDir.
 * Returns [{ source, size, output, sourceCount }] (output is relative to publicDir, with / separators).
 */
export function planSubsets({ publicDir = defaultPublicDir, dailyJsonFiles }) {
    const plan = [];
    for (const source of dailyJsonFiles) {
        if (EXCLUDED_SOURCES.has(source)) continue;
        const sourcePath = path.join(publicDir, source);
        if (!fs.existsSync(sourcePath)) continue;

        let count;
        try {
            const data = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
            if (!Array.isArray(data)) continue;
            count = data.length;
        } catch (e) {
            continue;
        }

        for (const size of subsetSizes(nominalSize(source, count))) {
            if (size > count) continue;
            plan.push({ source, size, output: subsetOutputPath(source, size), sourceCount: count });
        }
    }
    return plan;
}

/** Writes the planned files (only when the content changed). Returns the number written. */
export function writeSubsets({ publicDir = defaultPublicDir, plan }) {
    let written = 0;
    const sources = new Map();
    for (const { source, size, output } of plan) {
        if (!sources.has(source)) sources.set(source, JSON.parse(fs.readFileSync(path.join(publicDir, source), 'utf8')));
        const content = JSON.stringify(sources.get(source).slice(0, size), null, 2);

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

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const yml = fs.existsSync(defaultWorkflowPath) ? fs.readFileSync(defaultWorkflowPath, 'utf8') : '';
    const plan = planSubsets({ dailyJsonFiles: parseDailyJsonFiles(yml) });
    const written = writeSubsets({ plan });
    console.log(`Subsets: ${plan.length} smaller versions of ${new Set(plan.map(p => p.source)).size} lists (${written} written or updated).`);
}
