// Persistent per-list change logs in public/changes/<list>.json.
//
// fetch_list.mjs already computes the added/removed diff for the Discord notification; this
// stores the same information as a rolling per-list history (newest event first), so daily
// changes survive the ephemeral summary.json and can feed derived products like
// new-entries-this-week.json. Failures are never fatal for the scrape (the caller wraps in try).

import fs from 'fs';
import path from 'path';
import { DERIVED_EXCLUSIONS, normalizeSlug, writeIfChanged, daysAgo } from './derived_products.mjs';

const MAX_AGE_DAYS = 180;        // events older than this are pruned
const MAX_EVENTS = 300;         // hard cap of events per list (newest kept)
const MAX_FILMS_PER_EVENT = 50; // safety valve for a pathological day

/** The change log belonging to a list output file (public/<x>.json -> public/changes/<x>.json). */
export function changeLogPath(outputFile) {
    return path.join(path.dirname(outputFile), 'changes', path.basename(outputFile));
}

/** {slug, title, year} records, capped at MAX_FILMS_PER_EVENT entries. */
export function slimFilms(films) {
    if (!Array.isArray(films)) return [];
    return films.slice(0, MAX_FILMS_PER_EVENT).map(m => ({
        slug: normalizeSlug(m.clean_title),
        title: m.title || '',
        year: m.release_year || ''
    }));
}

/**
 * Merges two events of the SAME date with set algebra, so a re-run of the same day stays truthful
 * (one event per list per date): netAdded = (A_old ∪ A_new) − (R_old ∪ R_new), netRemoved the mirror.
 */
export function mergeSameDate(oldEvent, newEvent) {
    if (oldEvent.init || newEvent.init) {
        return { date: oldEvent.date, init: true, total: newEvent.total ?? oldEvent.total };
    }
    const oA = oldEvent.added || [];
    const oR = oldEvent.removed || [];
    const nA = newEvent.added || [];
    const nR = newEvent.removed || [];
    const addedSlugs = new Set([...oA, ...nA].map(f => f.slug));
    const removedSlugs = new Set([...oR, ...nR].map(f => f.slug));
    const pool = [...nA, ...oA, ...nR, ...oR];
    const find = (slug) => pool.find(f => f.slug === slug) || { slug, title: '', year: '' };
    const keep = (slugs, other) => [...slugs].filter(s => !other.has(s));
    return {
        date: oldEvent.date,
        added: keep(addedSlugs, removedSlugs).map(find),
        removed: keep(removedSlugs, addedSlugs).map(find),
        total: newEvent.total ?? oldEvent.total
    };
}

/** Drops events older than MAX_AGE_DAYS and keeps at most MAX_EVENTS (events must be newest-first). */
export function pruneEvents(events, today) {
    const minDate = daysAgo(MAX_AGE_DAYS, today);
    let kept = events.filter(e => (e.date || '') >= minDate);
    if (kept.length > MAX_EVENTS) kept = kept.slice(0, MAX_EVENTS);
    return kept;
}

/**
 * Appends one event to the change log of `outputFile`'s list. Writes nothing on no-op days.
 * Returns true when the log was written.
 */
export function appendChangeLog(outputFile, { date, added = [], removed = [], total, isFirst = false }) {
    const basename = path.basename(outputFile);
    if (DERIVED_EXCLUSIONS.has(basename)) return false; // personal lists get no public change log

    const logPath = changeLogPath(outputFile);
    let log = { list: basename, events: [] };
    if (fs.existsSync(logPath)) {
        try { log = JSON.parse(fs.readFileSync(logPath, 'utf8')); } catch (e) { /* start fresh */ }
    }
    if (!Array.isArray(log.events)) log.events = [];
    log.list = basename;

    if (isFirst) {
        // A first scrape is not "every film added": record the initialization only.
        log.events = [{ date, init: true, total }];
    } else if (added.length === 0 && removed.length === 0) {
        return false;
    } else {
        const event = { date, added: slimFilms(added), removed: slimFilms(removed), total };
        if (event.added.length < added.length || event.removed.length < removed.length) event.truncated = true;

        const newest = log.events[0];
        if (newest && newest.date === date) {
            const merged = mergeSameDate(newest, event);
            if (merged.added.length > MAX_FILMS_PER_EVENT) { merged.added = merged.added.slice(0, MAX_FILMS_PER_EVENT); merged.truncated = true; }
            if (merged.removed.length > MAX_FILMS_PER_EVENT) { merged.removed = merged.removed.slice(0, MAX_FILMS_PER_EVENT); merged.truncated = true; }
            // An add and a remove of the same film on the same day net to nothing: drop the event.
            if (!merged.init && merged.added.length === 0 && merged.removed.length === 0) {
                log.events.shift();
            } else {
                log.events[0] = merged;
            }
        } else {
            // Newest-first: insert before the first event with an older date (real runs append
            // "today" so this is an unshift; a clock regression still lands in the right place).
            let at = 0;
            while (at < log.events.length && (log.events[at].date || '') > date) at++;
            log.events.splice(at, 0, event);
        }
    }

    log.events = pruneEvents(log.events, date);
    writeIfChanged(logPath, JSON.stringify(log, null, 2) + '\n');
    return true;
}
