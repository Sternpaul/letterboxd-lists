// Builds public/film-index/: an inverted index from film slug to the lists containing it (with
// current position), sharded by the first character of the slug so a lookup downloads one small
// file instead of a multi-megabyte index. Powers "which lists contain this film?" searches on the
// site. Only source lists count (no subset files, which would double memberships), and personal
// lists are excluded.
//
// Shards are written compact (they are large); _index.json is the pretty manifest.
//
// Usage: node build_film_index.mjs

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DERIVED_EXCLUSIONS, DERIVED_ROOT_FILES, normalizeSlug, writeIfChanged, utcToday } from './derived_products.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');
const indexDir = path.join(publicDir, 'film-index');

/** The shard of a slug: its first character, or '_other' when it does not start with a-z. */
export function shardFor(slug) {
    const c = slug.charAt(0).toLowerCase();
    return (c >= 'a' && c <= 'z') ? c : '_other';
}

/** A root-level public file feeds the index iff it is a list, not a subset, personal or derived file. */
export function isIndexSource(fileName) {
    return fileName.endsWith('.json') && !DERIVED_EXCLUSIONS.has(fileName) && !DERIVED_ROOT_FILES.has(fileName);
}

/**
 * Pure index build over pre-loaded data: `sources` = { jsonName -> films[] }, iterated in a
 * DETERMINISTIC order (the caller sorts the keys; the first list alphabetically provides a film's
 * base metadata, upgraded by the first list carrying a resolved TMDb id). Duplicates within one
 * list count once (first position).
 */
export function buildIndex(sources) {
    const films = new Map(); // slug -> accumulator
    for (const [list, data] of Object.entries(sources)) {
        if (!Array.isArray(data)) continue;
        const seen = new Set();
        data.forEach((m, i) => {
            const slug = normalizeSlug(m.clean_title);
            if (!slug || seen.has(slug)) return;
            seen.add(slug);
            let f = films.get(slug);
            if (!f) {
                f = { slug, clean_title: m.clean_title, title: m.title || '', release_year: m.release_year || '', id: 0, imdb_id: null, lists: [] };
                films.set(slug, f);
            }
            if (f.id === 0 && m.id) {
                f.id = parseInt(m.id, 10) || 0;
                f.title = m.title || f.title;
                f.release_year = m.release_year || f.release_year;
                f.clean_title = m.clean_title;
                f.imdb_id = m.imdb_id || f.imdb_id;
            }
            f.lists.push({ list, position: i + 1 });
        });
    }

    const shards = new Map(); // shard -> films map (slug -> public record)
    for (const f of films.values()) {
        const shard = shardFor(f.slug);
        if (!shards.has(shard)) shards.set(shard, {});
        shards.get(shard)[f.slug] = {
            title: f.title,
            release_year: f.release_year,
            id: f.id,
            ...(f.imdb_id ? { imdb_id: f.imdb_id } : {}),
            lists: f.lists
        };
    }
    return { films, shards };
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const sources = {};
    for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
        if (!entry.isFile() || !isIndexSource(entry.name)) continue;
        try {
            sources[entry.name] = JSON.parse(fs.readFileSync(path.join(publicDir, entry.name), 'utf8'));
        } catch (e) {
            console.warn(`Film index: could not parse ${entry.name}: ${e.message}`);
        }
    }
    // deterministic metadata: alphabetically first list provides the base record
    const sorted = {};
    for (const name of Object.keys(sources).sort()) sorted[name] = sources[name];

    const { films, shards } = buildIndex(sorted);

    let written = 0;
    for (const [shard, shardFilms] of shards) {
        const letter = shard === '_other' ? '' : shard;
        if (writeIfChanged(path.join(indexDir, `${shard}.json`), JSON.stringify({ letter, films: shardFilms }))) written++;
    }
    // prune shard files that are no longer produced
    let removed = 0;
    if (fs.existsSync(indexDir)) {
        const expected = new Set([...shards.keys()].map(s => `${s}.json`).concat('_index.json'));
        for (const file of fs.readdirSync(indexDir)) {
            if (file.endsWith('.json') && !expected.has(file)) { fs.unlinkSync(path.join(indexDir, file)); removed++; }
        }
    }

    const manifest = {
        generated_at: utcToday(),
        films: films.size,
        sources: Object.keys(sorted).length,
        excluded: [...DERIVED_EXCLUSIONS],
        shards: Object.fromEntries([...shards.keys()].sort().map(s => [s, { file: `${s}.json`, films: Object.keys(shards.get(s)).length }])),
        schema: 'slug -> { title, release_year, id, imdb_id?, lists: [{ list, position }] }'
    };
    if (writeIfChanged(path.join(indexDir, '_index.json'), JSON.stringify(manifest, null, 2) + '\n')) written++;

    const totalBytes = [...shards.keys()].reduce((sum, s) => sum + fs.statSync(path.join(indexDir, `${s}.json`)).size, 0);
    console.log(`Film index: ${films.size} films across ${shards.size} shards (${(totalBytes / 1024 / 1024).toFixed(2)} MB, ${written} written, ${removed} removed).`);
}
