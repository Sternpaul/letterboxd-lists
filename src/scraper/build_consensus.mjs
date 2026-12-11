// Builds public/consensus-canon-top-250.json: a Borda-style aggregate of the famous canon lists
// this repository already tracks — the "consensus canon". A film's score is the sum of its
// contributions, where a ranked list contributes (N − position) / (N − 1) per film (so #1 of a
// 250-film list scores 1.0, its last entry ~0) and an unranked canon list contributes a flat
// 1.0 per membership. A film must appear in at least MIN_APPEARANCES canon lists.
//
// Pure local transform: reads the canon JSONs from public/. Not a Letterboxd list, so it gets no
// subsets and never enters official_lists.json.
//
// Usage: node build_consensus.mjs

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { subsetKind } from './make_subsets.mjs';
import { normalizeSlug, writeIfChanged } from './derived_products.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');

// Priority order: the first list containing a film with a resolved TMDb id provides its metadata.
export const CANON_SOURCES = [
    'sight-and-sounds-greatest-films-of-all-time.json',
    'they-shoot-pictures-dont-they-1000-greatest-1.json',
    'afi-100-years-100-movies.json',
    'imdb-top-250.json',
    'empire-500-greatest-movies-of-all-time-2008.json',
    'nyt-100-best-movies-of-the-21st-century.json',
    'reddit-r-movies-top-250-2019-edition.json',
    'criterion.json',
    'roger-eberts-great-movies-list.json',
    'edgar-wrights-1000-favorite-movies.json',
    '1001-movies-you-must-see-before-you-die.json'
];

export const MIN_SOURCES_PRESENT = 8; // below this the result would be degenerate: keep yesterday's file
export const MIN_APPEARANCES = 2;
export const CANON_SIZE = 250;

/**
 * Pure scoring over pre-loaded canon data: { jsonName -> films[] }. Only keys listed in
 * CANON_SOURCES are considered (a stray file cannot inject itself). Ranked-ness comes from the
 * same convention as the subsets (subsetKind), so there is one source of truth.
 */
export function scoreConsensus(sources) {
    const films = new Map(); // slug -> film accumulator

    for (const source of CANON_SOURCES) {
        const data = sources[source];
        if (!Array.isArray(data)) continue;
        const ranked = subsetKind(source) === 'top';
        const N = data.length;
        const seen = new Set();
        data.forEach((m, i) => {
            const slug = normalizeSlug(m.clean_title);
            if (!slug || seen.has(slug)) return; // a duplicate inside one list counts once
            seen.add(slug);

            let f = films.get(slug);
            if (!f) {
                f = { slug, score: 0, appearances: 0, bestRank: Infinity, lists: [], meta: null };
                films.set(slug, f);
            }
            f.score += ranked ? (N - i) / Math.max(N - 1, 1) : 1;
            f.appearances += 1;
            if (ranked) f.bestRank = Math.min(f.bestRank, i + 1);
            f.lists.push(source);
            // metadata: first canon source (in CANON_SOURCES order) wins, upgraded by a resolved id
            if (!f.meta) f.meta = m;
            else if (!f.meta.id && m.id) f.meta = m;
        });
    }

    const byYear = (m) => parseInt(String(m?.release_year || ''), 10) || 9999;
    const rank = (a, b) =>
        (b.score - a.score) ||
        (b.appearances - a.appearances) ||
        (a.bestRank - b.bestRank) ||
        (byYear(a.meta) - byYear(b.meta)) ||
        (a.meta?.title || '').localeCompare(b.meta?.title || '') ||
        (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);

    return [...films.values()]
        .filter(f => f.appearances >= MIN_APPEARANCES)
        .sort(rank)
        .slice(0, CANON_SIZE)
        .map((f, i) => ({
            title: f.meta.title,
            release_year: f.meta.release_year || '',
            clean_title: f.meta.clean_title,
            adult: false,
            id: parseInt(f.meta.id, 10) || 0,
            ...(f.meta.imdb_id ? { imdb_id: f.meta.imdb_id } : {}),
            consensus_rank: i + 1,
            consensus_score: Math.round(f.score * 1000) / 1000,
            consensus_lists: f.lists
        }));
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const sources = {};
    let present = 0;
    for (const source of CANON_SOURCES) {
        const sourcePath = path.join(publicDir, source);
        if (!fs.existsSync(sourcePath)) { console.warn(`Consensus: missing canon list ${source}`); continue; }
        try {
            sources[source] = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
            present++;
        } catch (e) {
            console.warn(`Consensus: could not parse ${source}: ${e.message}`);
        }
    }
    if (present < MIN_SOURCES_PRESENT) {
        console.warn(`Consensus: only ${present}/${CANON_SOURCES.length} canon lists readable (minimum ${MIN_SOURCES_PRESENT}); keeping the previous file.`);
    } else {
        const canon = scoreConsensus(sources);
        const content = JSON.stringify(canon, null, 2) + '\n';
        const written = writeIfChanged(path.join(publicDir, 'consensus-canon-top-250.json'), content);
        const top3 = canon.slice(0, 3).map(f => `#${f.consensus_rank} ${f.title}`).join(', ');
        console.log(`Consensus canon: ${canon.length} films from ${present} canon lists (${written ? 'written' : 'unchanged'}). Top: ${top3}`);
    }
}
