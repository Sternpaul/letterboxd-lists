// Exports every tracked list as a Trakt-importable CSV (trakt.tv -> Settings -> Import ->
// "CSV File"): public/trakt/<list>.csv. Every row carries an explicit action=watchlist, so an
// import adds films to the watchlist and never marks anything watched (Trakt's default for
// rows without timestamps is "history" = watched).
//
// Movie lists use imdb + tmdb id columns (Trakt falls back to title+year when an id is empty).
// The two miniseries lists are typed as shows and omit the tmdb column: their stored TMDb ids
// are movie ids (or 0), which would be wrong on a show row.
//
// Pure local transform; rows are emitted for every entry (zero-drop). Stale CSVs whose source
// list disappeared are pruned.
//
// Usage: node make_trakt_csv.mjs

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DERIVED_EXCLUSIONS, writeIfChanged } from './derived_products.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');
const traktDir = path.join(publicDir, 'trakt');

// Lists whose entries are shows, not movies (the miniseries lists).
const SHOW_SOURCES = new Set(['top-250-miniseries.json', 'top-100-documentary-miniseries.json']);

/** A root-level public file gets a CSV iff it is a list and not personal. */
export function isCsvSource(fileName) {
    return fileName.endsWith('.json') && !DERIVED_EXCLUSIONS.has(fileName);
}

/** RFC 4180: quote fields containing commas, quotes or line breaks; double the quotes inside. */
export function csvField(value) {
    const s = String(value ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The rows of one list as Trakt CSV text (header included, \n line endings, UTF-8, no BOM). */
export function toCsv(films, { isShow = false } = {}) {
    const lines = [isShow ? 'imdb,title,year,type,action' : 'imdb,tmdb,title,year,type,action'];
    for (const film of films || []) {
        const imdb = film.imdb_id || '';
        const tmdb = isShow ? '' : (film.id || '');
        const title = csvField(film.title || '');
        const year = film.release_year || '';
        lines.push(isShow
            ? `${imdb},${title},${year},show,watchlist`
            : `${imdb},${tmdb},${title},${year},movie,watchlist`);
    }
    return lines.join('\n') + '\n';
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    let written = 0;
    const produced = new Set();
    for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
        if (!entry.isFile() || !isCsvSource(entry.name)) continue;
        const isShow = SHOW_SOURCES.has(entry.name);
        let films;
        try {
            films = JSON.parse(fs.readFileSync(path.join(publicDir, entry.name), 'utf8'));
        } catch (e) {
            console.warn(`Trakt CSV: could not parse ${entry.name}: ${e.message}`);
            continue;
        }
        if (!Array.isArray(films)) continue; // root .json files that are not lists (e.g. status.json)
        const csvName = entry.name.replace(/\.json$/, '.csv');
        produced.add(csvName);
        if (writeIfChanged(path.join(traktDir, csvName), toCsv(films, { isShow }))) written++;
    }
    // prune CSVs whose source list no longer exists
    let removed = 0;
    if (fs.existsSync(traktDir)) {
        for (const file of fs.readdirSync(traktDir)) {
            if (file.endsWith('.csv') && !produced.has(file)) {
                fs.unlinkSync(path.join(traktDir, file));
                removed++;
            }
        }
    }
    const rows = [...produced].reduce((sum, csv) => {
        const text = fs.readFileSync(path.join(traktDir, csv), 'utf8');
        return sum + Math.max(text.trim().split('\n').length - 1, 0);
    }, 0);
    console.log(`Trakt CSV: ${produced.size} lists exported (${rows} rows, ${written} written or updated, ${removed} stale removed).`);
}
