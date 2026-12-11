// Generates Sonarr import lists for the two miniseries lists, in Sonarr's "Custom Lists"
// format: public/sonarr/<list>.json, an array of { title, tvdbId, tmdbId, imdbId }.
//
// Sonarr v4 resolves entries by tvdbId; Sonarr v5 (prerelease) also accepts tmdbId/imdbId.
// Entries whose TVDB id is not (yet) resolved keep tvdbId 0 with tmdbId/imdbId filled — Sonarr
// v4 silently skips those, v5 can still resolve them, and nothing is ever dropped.
//
// TVDB ids are resolved through the TMDb API (GET /3/tv/{tmdb_tv_id}/external_ids) using the
// TMDB_API_KEY secret, cached in src/scraper/sonarr_tvdb_cache.json; only new, unresolved or
// week-old entries are re-checked. WITHOUT the key (or on API errors) the outputs are
// regenerated from the cache only — existing files are never deleted.
//
// The stored TMDb ids on miniseries entries are TV ids (tmdb_tv_id, captured from Letterboxd's
// themoviedb.org/tv/ links); a few entries are TMDb movies and carry no tv id at all.
//
// Usage: node make_sonarr.mjs [--dry-run]

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pLimit from 'p-limit';
import { fetchWithRetry } from './utils.mjs';
import { writeIfChanged } from './derived_products.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');
const cachePath = path.join(__dirname, 'sonarr_tvdb_cache.json');

export const SONARR_SOURCES = ['top-250-miniseries.json', 'top-100-documentary-miniseries.json'];
export const RECHECK_DAYS = 7;

/**
 * Pure mapping of list entries to Sonarr custom-list rows. `tvdbOf(tmdbTvId)` supplies the
 * resolved TVDB id (0 when unknown). Rank order is preserved; every entry is emitted.
 */
export function toSonarrEntries(films, tvdbOf = () => 0) {
    return (films || []).map(m => ({
        title: m.title,
        tvdbId: (m.tmdb_tv_id ? (tvdbOf(m.tmdb_tv_id) || 0) : 0),
        tmdbId: m.tmdb_tv_id || 0,
        imdbId: m.imdb_id || ''
    }));
}

function loadCache() {
    if (fs.existsSync(cachePath)) {
        try { return JSON.parse(fs.readFileSync(cachePath, 'utf8')); } catch (e) { /* fresh */ }
    }
    return {};
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const dryRun = process.argv.includes('--dry-run');
    const apiKey = process.env.TMDB_API_KEY;
    const cache = loadCache();
    let cacheUpdated = false;

    // gather everything that needs a TVDB lookup
    const needsLookup = new Set();
    for (const source of SONARR_SOURCES) {
        let films;
        try { films = JSON.parse(fs.readFileSync(path.join(publicDir, source), 'utf8')); } catch (e) { continue; }
        for (const m of films) {
            if (!m.tmdb_tv_id) continue;
            const entry = cache[m.tmdb_tv_id];
            const checkedAt = entry?.checked_at ? Date.parse(entry.checked_at) : 0;
            const stale = !entry || entry.tvdb_id === 0 || (Date.now() - checkedAt) > RECHECK_DAYS * 86400000;
            if (stale) needsLookup.add(m.tmdb_tv_id);
        }
    }

    let resolved = 0;
    if (needsLookup.size > 0 && apiKey) {
        console.log(`Sonarr: resolving TVDB ids for ${needsLookup.size} miniseries entr(ies) via the TMDb API...`);
        const limit = pLimit(3);
        await Promise.all([...needsLookup].map(id => limit(async () => {
            try {
                const { data } = await fetchWithRetry(`https://api.themoviedb.org/3/tv/${id}/external_ids?api_key=${apiKey}`, {}, 3);
                const tvdbId = parseInt(data?.tvdb_id, 10) || 0;
                cache[id] = { tvdb_id: tvdbId, checked_at: new Date().toISOString() };
                if (tvdbId > 0) resolved++;
            } catch (e) {
                console.warn(`Sonarr: could not resolve TMDb tv id ${id}: ${e.message}`);
                cache[id] = { tvdb_id: cache[id]?.tvdb_id || 0, checked_at: new Date().toISOString() };
            }
            cacheUpdated = true;
            await new Promise(r => setTimeout(r, 250)); // polite pacing
        })));
    } else if (needsLookup.size > 0) {
        console.log(`Sonarr: TMDB_API_KEY is not set; regenerating from cache only (${needsLookup.size} entr(ies) unresolved).`);
    }

    const tvdbOf = (tvId) => cache[tvId]?.tvdb_id || 0;
    let written = 0;
    for (const source of SONARR_SOURCES) {
        const sourcePath = path.join(publicDir, source);
        if (!fs.existsSync(sourcePath)) { console.warn(`Sonarr: missing source list ${source}`); continue; }
        let films;
        try { films = JSON.parse(fs.readFileSync(sourcePath, 'utf8')); } catch (e) { console.warn(`Sonarr: could not parse ${source}: ${e.message}`); continue; }
        const entries = toSonarrEntries(films, tvdbOf);
        const withTvdb = entries.filter(e => e.tvdbId > 0).length;
        if (!dryRun && writeIfChanged(path.join(publicDir, 'sonarr', source), JSON.stringify(entries, null, 2) + '\n')) written++;
        console.log(`Sonarr: ${source} -> sonarr/${source}: ${entries.length} entr(ies), ${withTvdb} with tvdbId${apiKey ? '' : ' (resolve by adding TMDB_API_KEY, then re-run)'}.`);
    }

    if (cacheUpdated && !dryRun) {
        fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2) + '\n');
    }
    console.log(`Sonarr lists: ${written} written or updated${resolved > 0 ? `, ${resolved} TVDB id(s) resolved` : ''}.`);
}
