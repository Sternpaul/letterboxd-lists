// Derives per-list rank histories from the monthly archives (archives/YYYY-MM/) and a monthly
// "movers" digest, published under public/rank-history/. Runs in the monthly archive workflow
// right after the snapshot lands, so history lags the live lists by at most a month.
//
// public/rank-history/<list>.json:
//   { list, ranked, months: [ "2026-08", ... ], films: { "<slug>": [ 3, 3, null, 2 ] } }
// `months` is the GLOBAL timeline of archive months; films[slug][i] is the 1-based position in
// that month's snapshot, null when the film (or the whole list) was absent. `ranked: false`
// marks lists whose order is not "best first" (same convention as the subsets) — consumers
// must not compute climbers for them. Only lists with at least TWO month snapshots get a
// history file. Film metadata (title, ids) is deliberately NOT stored: it is available from
// the list JSONs and the film index, and history files rewrite every month (poor git delta
// compression), so they stay as small as possible.
//
// public/rank-history/movers/<YYYY-MM>.json: per list, the top climbers/droppers (ranked lists
// only, minimum rank change of 5), entries and exits, comparing the latest month with the latest
// earlier month the list existed in. The last 12 movers files are kept.
//
// Personal lists (the watchlist, the ratings) are excluded. No new network requests except one
// optional Discord movers embed.
//
// Usage: node build_rank_history.mjs [--dry-run]

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isIndexSource } from './build_film_index.mjs';
import { subsetKind } from './make_subsets.mjs';
import { DERIVED_EXCLUSIONS, normalizeSlug, writeIfChanged, utcToday } from './derived_products.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../');
const publicDir = path.join(rootDir, 'public');
const archivesDir = path.join(rootDir, 'archives');
const historyDir = path.join(publicDir, 'rank-history');

export const MIN_MONTHS = 2;       // a list needs this many snapshots to get a history
export const MIN_RANK_DELTA = 5;   // movers noise guard: smaller rank changes are ignored
export const TOP_N = 10;          // climbers/droppers per list
export const MAX_ENTER_EXIT = 25;  // entries/exits per list
export const KEEP_MOVERS = 12;     // movers/<month>.json retention

/** The sorted YYYY-MM month folders of the archives. */
export function collectArchiveMonths(archivesDirectory) {
    if (!fs.existsSync(archivesDirectory)) return [];
    return fs.readdirSync(archivesDirectory, { withFileTypes: true })
        .filter(e => e.isDirectory() && /^\d{4}-\d{2}$/.test(e.name))
        .map(e => e.name)
        .sort();
}

/**
 * Pure history build for one list. `monthFiles` is parallel to `months`: the parsed films[] of
 * each month's snapshot, or null when the list was not in that month's archive. Returns the
 * history object or null when the list has fewer than MIN_MONTHS snapshots.
 */
export function historyForList({ jsonName, months, monthFiles }) {
    const present = monthFiles.map(Array.isArray);
    if (present.filter(Boolean).length < MIN_MONTHS) return null;

    const films = new Map(); // slug -> ranks array
    monthFiles.forEach((data, monthIndex) => {
        if (!Array.isArray(data)) return;
        data.forEach((m, i) => {
            const slug = normalizeSlug(m.clean_title);
            if (!slug) return;
            let ranks = films.get(slug);
            if (!ranks) {
                ranks = new Array(months.length).fill(null);
                films.set(slug, ranks);
            }
            if (ranks[monthIndex] === null) ranks[monthIndex] = i + 1;
        });
    });

    return {
        list: jsonName,
        ranked: subsetKind(jsonName) === 'top',
        months: [...months],
        films: Object.fromEntries(films)
    };
}

/**
 * Resolves a film slug to its title from a list's snapshots (the freshest month wins).
 * Used by the movers digest, which is published with titles; the history files stay slim.
 */
export function makeTitleResolver(monthFiles) {
    const titles = new Map();
    for (const data of [...monthFiles].reverse()) {
        if (!Array.isArray(data)) continue;
        for (const m of data) {
            const slug = normalizeSlug(m.clean_title);
            if (slug && !titles.has(slug)) titles.set(slug, m.title || slug);
        }
    }
    return (slug) => titles.get(slug) || slug;
}

/**
 * The movers of one list: latest month vs. the latest earlier month the list existed in.
 * `titleOf(slug)` supplies display titles (the history files themselves stay slim).
 * Returns null when there is no earlier month to compare with or nothing moved.
 */
export function moversForList(history, titleOf = (slug) => slug) {
    const months = history.months;
    const present = months.map((_, i) => Object.values(history.films).some(r => r[i] !== null));
    let latest = -1;
    for (let i = months.length - 1; i >= 0; i--) { if (present[i]) { latest = i; break; } }
    let previous = -1;
    for (let i = latest - 1; i >= 0; i--) { if (present[i]) { previous = i; break; } }
    if (latest === -1 || previous === -1) return null;

    const climbers = [];
    const droppers = [];
    const entries = [];
    const exits = [];
    for (const [slug, ranks] of Object.entries(history.films)) {
        const now = ranks[latest];
        const before = ranks[previous];
        if (now !== null && before !== null) {
            const delta = before - now; // positive = climbed
            if (history.ranked && delta >= MIN_RANK_DELTA) climbers.push({ title: titleOf(slug), slug, from: before, to: now, delta });
            else if (history.ranked && -delta >= MIN_RANK_DELTA) droppers.push({ title: titleOf(slug), slug, from: before, to: now, delta });
        } else if (now !== null) {
            entries.push({ title: titleOf(slug), slug, position: now });
        } else if (before !== null) {
            exits.push({ title: titleOf(slug), slug, previous_position: before });
        }
    }
    climbers.sort((a, b) => b.delta - a.delta);
    droppers.sort((a, b) => a.delta - b.delta);

    const result = {
        list: history.list,
        month: months[latest],
        previous_month: months[previous],
        ...(history.ranked ? {
            climbers: climbers.slice(0, TOP_N),
            droppers: droppers.slice(0, TOP_N)
        } : {}),
        entries: entries.slice(0, MAX_ENTER_EXIT),
        exits: exits.slice(0, MAX_ENTER_EXIT),
        entries_total: entries.length,
        exits_total: exits.length
    };
    const moved = (result.climbers?.length || 0) + (result.droppers?.length || 0) + entries.length + exits.length;
    return moved === 0 ? null : result;
}

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));
if (isMain) {
    const dryRun = process.argv.includes('--dry-run');
    const months = collectArchiveMonths(archivesDir);
    if (months.length === 0) {
        console.log('Rank history: no archive months found; nothing to do.');
    } else {
        const sourceLists = fs.readdirSync(publicDir, { withFileTypes: true })
            .filter(e => e.isFile() && isIndexSource(e.name))
            .map(e => e.name)
            .sort();

        let written = 0;
        let histories = 0;
        const produced = new Set();
        const moversByList = [];
        for (const jsonName of sourceLists) {
            const monthFiles = months.map(m => {
                const p = path.join(archivesDir, m, jsonName);
                if (!fs.existsSync(p)) return null;
                try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; }
            });
            const history = historyForList({ jsonName, months, monthFiles });
            if (!history) continue;
            histories++;
            produced.add(jsonName);
            if (!dryRun && writeIfChanged(path.join(historyDir, jsonName), JSON.stringify(history, null, 2) + '\n')) written++;

            const movers = moversForList(history, makeTitleResolver(monthFiles));
            if (movers) moversByList.push(movers);
        }

        // prune history files of lists that no longer qualify
        let removed = 0;
        if (fs.existsSync(historyDir) && !dryRun) {
            for (const file of fs.readdirSync(historyDir, { withFileTypes: true })) {
                if (!file.isFile() || !file.name.endsWith('.json')) continue;
                if (!produced.has(file.name)) { fs.unlinkSync(path.join(historyDir, file.name)); removed++; }
            }
        }

        // movers digest for the newest archive month
        const latestMonth = months[months.length - 1];
        let moversWritten = 0;
        if (moversByList.length > 0 && !dryRun) {
            const digest = {
                month: latestMonth,
                generated_at: utcToday(),
                lists: moversByList
            };
            if (writeIfChanged(path.join(historyDir, 'movers', `${latestMonth}.json`), JSON.stringify(digest, null, 2) + '\n')) moversWritten++;
            // retention: keep only the newest KEEP_MOVERS movers files
            const moversDir = path.join(historyDir, 'movers');
            const keep = fs.readdirSync(moversDir).filter(f => f.endsWith('.json')).sort().slice(-KEEP_MOVERS);
            for (const file of fs.readdirSync(moversDir)) {
                if (file.endsWith('.json') && !keep.includes(file)) fs.unlinkSync(path.join(moversDir, file));
            }
        }

        console.log(`Rank history: ${histories} lists over ${months.length} archive month(s) (${months[0]}..${latestMonth}), ${written} written or updated, ${removed} stale removed; movers: ${moversByList.length} list(s) in ${latestMonth} (${moversWritten} written).`);

        // --- optional Discord movers digest ---
        if (moversByList.length > 0) {
            const allClimbers = moversByList.flatMap(m => (m.climbers || []).map(c => ({ ...c, list: m.list })))
                .sort((a, b) => b.delta - a.delta).slice(0, 15);
            const totalEntries = moversByList.reduce((sum, m) => sum + m.entries_total, 0);
            const totalExits = moversByList.reduce((sum, m) => sum + m.exits_total, 0);
            const pretty = (list) => list.replace(/\.json$/, '').replace(/-/g, ' ');
            const embed = {
                title: `📈 Movers: ${latestMonth} vs previous month`,
                description: (allClimbers.length > 0
                    ? `**Biggest climbers:**\n${allClimbers.map(c => `• **${c.title}** ${c.from} → ${c.to} (${pretty(c.list)})`).join('\n')}\n\n`
                    : '') + `**${totalEntries}** entr(ies) and **${totalExits}** exit(s) across ${moversByList.length} list(s).`,
                color: 5763719, // green
                footer: { text: 'Rank history is derived from the monthly archives.' }
            };
            const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
            if (dryRun) {
                console.log('DRY_RUN: would post the following movers embed:');
                console.log(JSON.stringify(embed, null, 2));
            } else if (webhookUrl) {
                const { default: axios } = await import('axios');
                axios.post(webhookUrl, {
                    username: 'Letterboxd Radarr Tracker',
                    avatar_url: 'https://a.ltrbxd.com/logos/letterboxd-mac-icon.png',
                    embeds: [embed]
                }).then(() => console.log('Movers embed sent to Discord.'))
                  .catch(err => console.warn('Could not post the movers embed:', err.response?.data || err.message));
            }
        }
    }
}
