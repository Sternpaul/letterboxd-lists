// Shared helpers for the derived data products (change logs, new-entries-this-week, consensus
// canon, film index). Keeps the personal-list exclusion rule in ONE place: nothing derived from
// personal data (the watchlist, the ratings) may end up in a public derived product.

import fs from 'fs';
import path from 'path';

// Lists that never feed a derived product (personal data).
export const DERIVED_EXCLUSIONS = new Set(['sternpaul-watchlist.json', 'ratings.json']);

// Root-level public files that are themselves derived, not Letterboxd lists. Excluded from the
// monthly archives and from the film index (a snapshot of them would be stale and misleading).
export const DERIVED_ROOT_FILES = new Set(['new-entries-this-week.json', 'consensus-canon-top-250.json']);

export { normalizeSlug } from './utils.mjs';

/** Today in UTC as YYYY-MM-DD. */
export function utcToday() {
    return new Date().toISOString().split('T')[0];
}

/** The date N days before `today` (UTC, YYYY-MM-DD). */
export function daysAgo(n, today = utcToday()) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().split('T')[0];
}

/**
 * Writes content only when it actually changed (no-op days cause zero git churn).
 * Returns true when the file was written.
 */
export function writeIfChanged(filePath, content) {
    const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null;
    const normalize = (s) => s.replace(/\r\n/g, '\n').trim();
    if (existing !== null && normalize(existing) === normalize(content)) return false;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
    return true;
}
