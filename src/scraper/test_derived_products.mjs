import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { isCacheStale } from './utils.mjs';
import { changeLogPath, slimFilms, mergeSameDate, pruneEvents, appendChangeLog } from './change_log.mjs';
import { activeScrapeSet, selectRecentAdditions, WINDOW_DAYS } from './build_recent_additions.mjs';
import { scoreConsensus, CANON_SOURCES, MIN_APPEARANCES } from './build_consensus.mjs';
import { shardFor, isIndexSource, buildIndex } from './build_film_index.mjs';
import { csvField, toCsv, isCsvSource } from './make_trakt_csv.mjs';
import { toSonarrEntries } from './make_sonarr.mjs';
import { insertScrapeLine, estimateFilmCount, MAX_LIST_FILMS } from './add_list_from_url.mjs';
import { daysBetween, staleColor, makeBadge } from './generate_status.mjs';
import { collectArchiveMonths, historyForList, moversForList, makeTitleResolver } from './build_rank_history.mjs';
import { daysAgo, utcToday } from './derived_products.mjs';

console.log('\n🧪 Running Derived Products Test Suite...\n');

let passedTests = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`  ✅ PASS: ${name}`);
        passedTests++;
    } catch (err) {
        console.error(`  ❌ FAIL: ${name}`);
        console.error(err);
        process.exit(1);
    }
}

const film = (slug, title, year = '2000', id = 1) => ({ title: title || slug, release_year: year, clean_title: `/film/${slug}/`, adult: false, id });
const TODAY = '2026-12-12';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'derived-'));

// ---------------------------------------------------------------
// change_log.mjs
// ---------------------------------------------------------------

test('A first scrape records an init event, not every film as added', () => {
    const dir = tmp();
    const out = path.join(dir, 'a.json');
    appendChangeLog(out, { date: TODAY, added: [film('x')], removed: [], total: 1, isFirst: true });
    const log = JSON.parse(fs.readFileSync(changeLogPath(out), 'utf8'));
    assert.deepStrictEqual(log.events, [{ date: TODAY, init: true, total: 1 }]);
});

test('Added/removed are stored slim, newest event first; no-op days write nothing', () => {
    const dir = tmp();
    const out = path.join(dir, 'a.json');
    assert.strictEqual(appendChangeLog(out, { date: TODAY, added: [], removed: [], total: 5 }), false);
    assert.strictEqual(fs.existsSync(changeLogPath(out)), false, 'no-op day must not create a file');
    appendChangeLog(out, { date: TODAY, added: [film('x', 'X')], removed: [film('y', 'Y')], total: 5 });
    appendChangeLog(out, { date: daysAgo(1, TODAY), added: [film('z', 'Z')], removed: [], total: 6 });
    const log = JSON.parse(fs.readFileSync(changeLogPath(out), 'utf8'));
    assert.strictEqual(log.events.length, 2);
    assert.strictEqual(log.events[0].date, TODAY);
    assert.deepStrictEqual(log.events[0].added, [{ slug: 'x', title: 'X', year: '2000' }]);
    assert.deepStrictEqual(log.events[0].removed, [{ slug: 'y', title: 'Y', year: '2000' }]);
    assert.strictEqual(log.events[1].date, daysAgo(1, TODAY));
});

test('Same-date merge nets an add-then-remove of the same film to nothing (event dropped)', () => {
    const dir = tmp();
    const out = path.join(dir, 'a.json');
    appendChangeLog(out, { date: TODAY, added: [film('x', 'X')], removed: [], total: 5 });
    assert.strictEqual(appendChangeLog(out, { date: TODAY, added: [], removed: [film('x', 'X')], total: 4 }), true);
    const log = JSON.parse(fs.readFileSync(changeLogPath(out), 'utf8'));
    assert.strictEqual(log.events.length, 0, 'net-nothing event is dropped');
});

test('Same-date merge keeps both sides of a disjoint re-run', () => {
    const oldEvent = { date: TODAY, added: [{ slug: 'a', title: 'A', year: '' }], removed: [], total: 5 };
    const newEvent = { date: TODAY, added: [{ slug: 'b', title: 'B', year: '' }], removed: [{ slug: 'c', title: 'C', year: '' }], total: 6 };
    const merged = mergeSameDate(oldEvent, newEvent);
    assert.deepStrictEqual(merged.added.map(f => f.slug).sort(), ['a', 'b']);
    assert.deepStrictEqual(merged.removed.map(f => f.slug), ['c']);
    assert.strictEqual(merged.total, 6);
});

test('Events are pruned after 180 days and capped at 300', () => {
    // age limit: day 180 is kept, day 181 is dropped
    const old = [{ date: daysAgo(0, TODAY) }, { date: daysAgo(180, TODAY) }, { date: daysAgo(181, TODAY) }];
    assert.strictEqual(pruneEvents(old, TODAY).length, 2);
    // count limit: 350 events inside the window are capped at 300 (dates may repeat in a burst)
    const many = Array.from({ length: 350 }, (_, i) => ({ date: daysAgo(i % 180, TODAY), added: [{ slug: 'f' + i, title: 'F', year: '' }], removed: [] }));
    assert.strictEqual(pruneEvents(many, TODAY).length, 300);
});

test('A pathological day is capped at 50 films per event and flagged', () => {
    const many = Array.from({ length: 60 }, (_, i) => film('f' + i));
    assert.strictEqual(slimFilms(many).length, 50);
    const dir = tmp();
    const out = path.join(dir, 'a.json');
    appendChangeLog(out, { date: TODAY, added: many, removed: [], total: 60 });
    const log = JSON.parse(fs.readFileSync(changeLogPath(out), 'utf8'));
    assert.strictEqual(log.events[0].added.length, 50);
    assert.strictEqual(log.events[0].truncated, true);
});

test('Personal lists never get a public change log', () => {
    const dir = tmp();
    for (const personal of ['sternpaul-watchlist.json', 'ratings.json']) {
        const out = path.join(dir, personal);
        assert.strictEqual(appendChangeLog(out, { date: TODAY, added: [film('x')], removed: [], total: 1 }), false);
        assert.strictEqual(fs.existsSync(changeLogPath(out)), false);
    }
});

// ---------------------------------------------------------------
// build_recent_additions.mjs
// ---------------------------------------------------------------

test('Only films added inside the 7-day window (and still present) are selected', () => {
    // 'churned-out' was added 2 days ago but has since left the list again: excluded
    const current = { 'a.json': [film('in-window'), film('too-old')] };
    const changeLogs = {
        'a.json': [
            { date: daysAgo(WINDOW_DAYS - 1, TODAY), added: [{ slug: 'in-window', title: 'In Window', year: '2026' }] },
            { date: daysAgo(WINDOW_DAYS, TODAY), added: [{ slug: 'too-old', title: 'Too Old', year: '2026' }] },
            { date: daysAgo(2, TODAY), added: [{ slug: 'churned-out', title: 'Churned', year: '2026' }] },
            { date: daysAgo(3, TODAY), init: true, total: 10 }
        ]
    };
    const entries = selectRecentAdditions({ today: TODAY, changeLogs, currentLists: current, dailySet: new Set(['a.json']) });
    assert.deepStrictEqual(entries.map(e => e.clean_title), ['/film/in-window/']);
    assert.strictEqual(entries[0].first_seen, daysAgo(WINDOW_DAYS - 1, TODAY));
});

test('A film entering several lists is deduped and carries all of them, sorted', () => {
    const slug = '/film/shared-film/';
    const current = { 'a.json': [film('shared-film')], 'b.json': [film('shared-film')] };
    const changeLogs = {
        'a.json': [{ date: daysAgo(1, TODAY), added: [{ slug: 'shared-film', title: 'Shared Film', year: '2024' }] }],
        'b.json': [{ date: daysAgo(2, TODAY), added: [{ slug: 'shared-film', title: 'Shared Film', year: '2024' }] }]
    };
    const entries = selectRecentAdditions({ today: TODAY, changeLogs, currentLists: current, dailySet: new Set(['a.json', 'b.json']) });
    assert.strictEqual(entries.length, 1);
    assert.deepStrictEqual(entries[0].lists, ['a.json', 'b.json']);
    assert.strictEqual(entries[0].first_seen, daysAgo(2, TODAY), 'earliest add in the window wins');
});

test('Metadata prefers a record with a resolved TMDb id; the list is Radarr-shaped', () => {
    const zero = { ...film('f', 'F', '2026', 0), imdb_id: undefined };
    const resolved = film('f', 'F', '2026', 42);
    const entries = selectRecentAdditions({
        today: TODAY,
        changeLogs: { 'a.json': [{ date: TODAY, added: [{ slug: 'f', title: 'F', year: '2026' }] }] },
        currentLists: { 'a.json': [zero, resolved] },
        dailySet: new Set(['a.json'])
    });
    // currentSlugs maps slug -> record; the last record with the same slug wins the map, the
    // upgrade rule then keeps whichever record carries a non-zero id
    assert.strictEqual(entries[0].id, 42);
    assert.ok(['title', 'release_year', 'clean_title', 'adult', 'id', 'first_seen', 'lists'].every(k => k in entries[0]));
});

test('No change logs yet yields an empty (but existing) list', () => {
    const entries = selectRecentAdditions({ today: TODAY, changeLogs: {}, currentLists: { 'a.json': [film('x')] }, dailySet: new Set(['a.json']) });
    assert.deepStrictEqual(entries, []);
});

test('The active scrape set includes local daily lists and in-season seasonal lists, never personal ones', () => {
    const yml = [
        '          scrape_list official/list/a/ ../../public/a.json',
        '          seasonal_scrape_list "12 01" someuser/list/christmas/ ../../public/christmas-films-ranked.json',
        '          seasonal_scrape_list "09" tiff_net/list/peoples/ ../../public/tiff-peoples-choice-award-winners.json'
    ].join('\n');
    const set = activeScrapeSet({ ymlContent: yml, localDaily: ['popular-this-week.json', 'sternpaul-watchlist.json'], today: TODAY });
    assert.ok(set.has('a.json') && set.has('popular-this-week.json'));
    assert.ok(set.has('christmas-films-ranked.json'), 'December is in season');
    assert.ok(!set.has('tiff-peoples-choice-award-winners.json'), 'September list is out of season in December');
    assert.ok(!set.has('sternpaul-watchlist.json'), 'personal list is excluded');
});

// ---------------------------------------------------------------
// build_consensus.mjs
// ---------------------------------------------------------------

test('Ranked lists contribute (N - i) / (N - 1); unranked canon lists contribute a flat 1.0', () => {
    const sources = {
        'afi-100-years-100-movies.json': [film('a', 'A'), film('b', 'B'), film('c', 'C')], // ranked, N=3
        'criterion.json': [film('a', 'A'), film('c', 'C'), film('d', 'D')] // unranked (subsetKind -> sample)
    };
    const canon = scoreConsensus(sources);
    const by = (slug) => canon.find(f => f.clean_title === `/film/${slug}/`);
    assert.ok(by('a'), 'a appears in two canon lists -> eligible');
    assert.ok(!by('b') && !by('d'), 'single appearances are below the threshold');
    assert.strictEqual(by('a').consensus_score, 3 / 2 + 1, 'ranked #1 of 3 (1.5) plus a flat 1.0 membership');
    assert.strictEqual(by('c').consensus_score, 1 / 2 + 1, 'ranked #3 of 3 (0.5) plus a flat 1.0 membership');
});

test('Films below the appearance threshold are excluded', () => {
    const sources = {
        'afi-100-years-100-movies.json': [film('a', 'A')],
        'criterion.json': [film('b', 'B')]
    };
    const canon = scoreConsensus(sources);
    assert.deepStrictEqual(canon, [], 'each film appears in only one canon list');
    assert.strictEqual(MIN_APPEARANCES, 2);
});

test('Duplicates inside one canon list count once; scoring is deterministic', () => {
    const sources = {
        'afi-100-years-100-movies.json': [film('a', 'A'), film('a', 'A'), film('b', 'B')],
        'imdb-top-250.json': [film('b', 'B'), film('a', 'A')]
    };
    const run1 = scoreConsensus(sources);
    const run2 = scoreConsensus(sources);
    assert.deepStrictEqual(run1, run2, 'byte-identical across runs');
    const a = run1.find(f => f.clean_title === '/film/a/');
    assert.strictEqual(a.consensus_lists.length, 2, 'duplicate within one list does not double count');
    assert.ok(a.consensus_rank < run1.find(f => f.clean_title === '/film/b/').consensus_rank, 'a is #1 in AFI and beats b');
});

test('Only canon sources can contribute, in CANON_SOURCES priority order for metadata', () => {
    const sources = {
        'afi-100-years-100-movies.json': [film('a', 'A From AFI', '2001', 11)],
        'imdb-top-250.json': [film('a', 'A From IMDb', '2001', 22)],
        'not-a-canon-list.json': [film('a', 'Intruder', '2001', 99)]
    };
    const canon = scoreConsensus(sources);
    const a = canon.find(f => f.clean_title === '/film/a/');
    assert.strictEqual(a.title, 'A From AFI', 'first canon source in priority order provides metadata');
    assert.deepStrictEqual(a.consensus_lists, ['afi-100-years-100-movies.json', 'imdb-top-250.json']);
    assert.strictEqual(CANON_SOURCES.length, 11);
});

// ---------------------------------------------------------------
// build_film_index.mjs
// ---------------------------------------------------------------

test('Shards key on the slug first character ("the-godfather" -> t), non a-z -> _other', () => {
    assert.strictEqual(shardFor('the-godfather'), 't');
    assert.strictEqual(shardFor('2001-a-space-odyssey'), '_other');
    assert.strictEqual(shardFor('amelie'), 'a');
});

test('Personal, derived and non-list files are never index sources', () => {
    assert.strictEqual(isIndexSource('top-250-horror-films.json'), true);
    assert.strictEqual(isIndexSource('sternpaul-watchlist.json'), false, 'personal list');
    assert.strictEqual(isIndexSource('ratings.json'), false, 'personal ratings');
    assert.strictEqual(isIndexSource('new-entries-this-week.json'), false, 'derived output');
    assert.strictEqual(isIndexSource('consensus-canon-top-250.json'), false, 'derived output');
    assert.strictEqual(isIndexSource('notes.txt'), false);
});

test('The index records positions per list and dedupes within a list', () => {
    const sources = {
        'a.json': [film('x', 'X', '2001', 7), film('y', 'Y', '2002', 0), film('x', 'X', '2001', 7)],
        'b.json': [film('y', 'Y', '2002', 8)]
    };
    const { films, shards } = buildIndex(sources);
    const x = films.get('x');
    assert.deepStrictEqual(x.lists, [{ list: 'a.json', position: 1 }], 'duplicate within a list counts once');
    const y = shards.get(shardFor('y'))['y'];
    assert.deepStrictEqual(y.lists, [{ list: 'a.json', position: 2 }, { list: 'b.json', position: 1 }]);
    assert.strictEqual(y.id, 8, 'a resolved id from any list upgrades a zero');
});

// ---------------------------------------------------------------
// Cross-cutting
// ---------------------------------------------------------------

test('A fixture with personal lists feeds no derived output', () => {
    const fixtureFiles = ['sternpaul-watchlist.json', 'ratings.json', 'top-250-horror-films.json'];
    assert.deepStrictEqual(fixtureFiles.filter(isIndexSource), ['top-250-horror-films.json']);
    const dir = tmp();
    for (const personal of fixtureFiles.slice(0, 2)) {
        assert.strictEqual(appendChangeLog(path.join(dir, personal), { date: TODAY, added: [film('x')], removed: [], total: 1 }), false);
    }
    assert.strictEqual(fs.readdirSync(dir).length, 0, 'no change logs written at all');
});

test('daysAgo and utcToday agree on the UTC calendar', () => {
    assert.strictEqual(daysAgo(0, TODAY), TODAY);
    assert.strictEqual(daysAgo(7, '2026-12-12'), '2026-12-05');
    assert.strictEqual(daysAgo(1, '2026-03-01'), '2026-02-28', 'month and leap-year boundaries');
    assert.match(utcToday(), /^\d{4}-\d{2}-\d{2}$/);
});

// ---------------------------------------------------------------
// make_trakt_csv.mjs
// ---------------------------------------------------------------

test('CSV fields are quoted only when needed, with doubled quotes inside', () => {
    assert.strictEqual(csvField('Psycho'), 'Psycho');
    assert.strictEqual(csvField('The Good, the Bad and the Ugly'), '"The Good, the Bad and the Ugly"');
    assert.strictEqual(csvField('A "great" film'), '"A ""great"" film"');
    assert.strictEqual(csvField('Line\nbreak'), '"Line\nbreak"');
    assert.strictEqual(csvField(undefined), '');
});

test('Movie CSVs carry imdb+tmdb columns and an explicit watchlist action', () => {
    const csv = toCsv([
        { ...film('psycho', 'Psycho', '1960', 1639), imdb_id: 'tt0054211' },
        film('obscure-thing', 'Obscure Thing', '2024', 0)
    ]);
    const [header, row1, row2] = csv.split('\n');
    assert.strictEqual(header, 'imdb,tmdb,title,year,type,action');
    assert.strictEqual(row1, 'tt0054211,1639,Psycho,1960,movie,watchlist');
    assert.strictEqual(row2, ',,Obscure Thing,2024,movie,watchlist', 'missing ids stay empty (Trakt falls back to title+year)');
});

test('Miniseries CSVs are typed as shows without a tmdb column', () => {
    const csv = toCsv([
        { ...film('chernobyl', 'Chernobyl', '2019', 87108), imdb_id: 'tt7366338' }
    ], { isShow: true });
    const [header, row] = csv.split('\n');
    assert.strictEqual(header, 'imdb,title,year,type,action');
    assert.strictEqual(row, 'tt7366338,Chernobyl,2019,show,watchlist');
});

test('CSV sources are all root lists except the personal ones', () => {
    assert.strictEqual(isCsvSource('top-250-horror-films.json'), true);
    assert.strictEqual(isCsvSource('consensus-canon-top-250.json'), true, 'derived film lists are exportable too');
    assert.strictEqual(isCsvSource('sternpaul-watchlist.json'), false, 'personal list');
    assert.strictEqual(isCsvSource('ratings.json'), false, 'personal ratings');
});

// ---------------------------------------------------------------
// generate_status.mjs (heartbeat + badges)
// ---------------------------------------------------------------

test('daysBetween counts whole UTC days and treats missing dates as never', () => {
    assert.strictEqual(daysBetween('2026-12-12', '2026-12-12'), 0);
    assert.strictEqual(daysBetween('2026-12-10', '2026-12-12'), 2);
    assert.strictEqual(daysBetween('2026-02-28', '2026-03-01'), 1, 'month boundary');
    assert.strictEqual(daysBetween(null, '2026-12-12'), Infinity);
    assert.strictEqual(daysBetween('garbage', '2026-12-12'), Infinity);
});

test('The freshness badge color flips at 2 and 7 days', () => {
    assert.strictEqual(staleColor(0), 'green');
    assert.strictEqual(staleColor(2), 'green');
    assert.strictEqual(staleColor(3), 'yellow');
    assert.strictEqual(staleColor(7), 'yellow');
    assert.strictEqual(staleColor(8), 'red');
    assert.strictEqual(staleColor(Infinity), 'red', 'a never-scraped list is red');
});

test('Badges use the shields.io endpoint schema', () => {
    assert.deepStrictEqual(
        makeBadge({ label: 'last sync', message: '2026-12-12', color: 'green' }),
        { schemaVersion: 1, label: 'last sync', message: '2026-12-12', color: 'green', cacheSeconds: 3600 }
    );
});

// ---------------------------------------------------------------
// make_sonarr.mjs (Sonarr custom lists)
// ---------------------------------------------------------------

test('A miniseries entry with a TMDb tv id is not cache-stale even without a movie id', () => {
    const miniseries = {
        title: 'Chernobyl',
        release_year: '2019',
        clean_title: '/film/chernobyl/',
        adult: false,
        id: 0,
        tmdb_tv_id: 87108,
        imdb_id: 'tt7366338',
        cached_at: '2024-01-01T00:00:00.000Z'
    };
    assert.strictEqual(isCacheStale(miniseries), false, 'the tv id resolves it');
    const withoutTv = { ...miniseries, tmdb_tv_id: 0 };
    assert.strictEqual(isCacheStale(withoutTv), true, 'neither id: retry');
});

test('Sonarr entries carry tvdbId from the resolver, tmdbId from the tv id, and never drop a row', () => {
    const films = [
        { ...film('chernobyl', 'Chernobyl', '2019', 0), tmdb_tv_id: 87108, imdb_id: 'tt7366338' },
        { ...film('jojo-part-1', 'JoJo Part 1', '2013', 1377463) }, // a TMDb movie, no tv id
        film('mystery-show', 'Mystery Show', '2026', 0) // nothing at all
    ];
    const tvdbOf = (tvId) => (tvId === 87108 ? 129833 : 0);
    const entries = toSonarrEntries(films, tvdbOf);
    assert.strictEqual(entries.length, 3, 'zero-drop: every entry is emitted');
    assert.deepStrictEqual(entries[0], { title: 'Chernobyl', tvdbId: 129833, tmdbId: 87108, imdbId: 'tt7366338' });
    assert.deepStrictEqual(entries[1], { title: 'JoJo Part 1', tvdbId: 0, tmdbId: 0, imdbId: '' });
    assert.deepStrictEqual(entries[2], { title: 'Mystery Show', tvdbId: 0, tmdbId: 0, imdbId: '' });
    // without any resolver the same list still comes out, just unresolved
    assert.strictEqual(toSonarrEntries(films)[0].tvdbId, 0);
});

// ---------------------------------------------------------------
// build_rank_history.mjs (rank history + movers)
// ---------------------------------------------------------------

const MONTHS = ['2026-08', '2026-09', '2026-10', '2026-11'];

test('Rank histories align to the global month timeline with nulls for absence', () => {
    const monthFiles = [
        [film('a', 'A', '2001', 11), film('b', 'B', '2002', 22)],
        [film('b', 'B', '2002', 0), film('a', 'A', '2001', 11)],
        null,
        [film('a', 'A', '2001', 11), film('c', 'C', '2003', 33)]
    ];
    const history = historyForList({ jsonName: 'top-250-test-films.json', months: MONTHS, monthFiles });
    assert.strictEqual(history.ranked, true);
    assert.deepStrictEqual(history.months, MONTHS);
    assert.deepStrictEqual(history.films['a'], [1, 2, null, 1]);
    assert.deepStrictEqual(history.films['b'], [2, 1, null, null]);
    assert.deepStrictEqual(history.films['c'], [null, null, null, 2]);
    // titles are resolved from the snapshots, not stored in the slim history
    const titleOf = makeTitleResolver(monthFiles);
    assert.strictEqual(titleOf('c'), 'C');
    assert.strictEqual(titleOf('b'), 'B');
});

test('Unranked lists and lists with fewer than two snapshots are handled', () => {
    assert.strictEqual(historyForList({ jsonName: 'x.json', months: MONTHS, monthFiles: [null, null, [film('a', 'A')], null] }), null, 'single snapshot: no history');
    const unranked = historyForList({ jsonName: 'criterion.json', months: MONTHS, monthFiles: [[film('a', 'A')], [film('a', 'A'), film('b', 'B')], null, null] });
    assert.strictEqual(unranked.ranked, false, 'subsetKind convention: sample lists are unranked');
});

test('Movers: climbers, droppers, entries and exits; small rank changes are noise', () => {
    // 20 slots, identical fillers in both months so only the named films move
    const mk = (positions) => {
        const arr = Array.from({ length: 20 }, (_, i) => film('filler-' + (i + 1), 'F' + (i + 1)));
        for (const [slug, pos] of Object.entries(positions)) arr[pos - 1] = film(slug, slug.toUpperCase());
        return arr;
    };
    const monthFiles = [
        null,
        mk({ dropper: 1, gone: 2, stayer: 3, small: 4, climber: 20 }),
        null,
        mk({ dropper: 20, climber: 1, 'new': 2, stayer: 3, small: 4 })
    ];
    const history = historyForList({ jsonName: 'top-250-test-films.json', months: MONTHS, monthFiles });
    const titleOf = (slug) => slug.toUpperCase();
    const movers = moversForList(history, titleOf);
    assert.strictEqual(movers.month, '2026-11');
    assert.strictEqual(movers.previous_month, '2026-09');
    assert.deepStrictEqual(movers.climbers, [{ title: 'CLIMBER', slug: 'climber', from: 20, to: 1, delta: 19 }]);
    assert.deepStrictEqual(movers.droppers, [{ title: 'DROPPER', slug: 'dropper', from: 1, to: 20, delta: -19 }]);
    assert.deepStrictEqual(movers.entries, [{ title: 'NEW', slug: 'new', position: 2 }]);
    assert.deepStrictEqual(movers.exits, [{ title: 'GONE', slug: 'gone', previous_position: 2 }]);
    assert.ok(!movers.climbers.some(c => c.slug === 'small' || c.slug === 'stayer'), 'unmoved films are noise');
});

test('A film returning after an absence is an entry, not a climber', () => {
    const monthFiles = [
        [film('returning', 'R'), film('x1', 'X1'), film('x2', 'X2')],
        [film('a', 'A'), film('b', 'B')],
        null,
        [film('b', 'B'), film('a', 'A'), film('returning', 'R')]
    ];
    const history = historyForList({ jsonName: 'top-250-test-films.json', months: MONTHS, monthFiles });
    const movers = moversForList(history, (slug) => slug.toUpperCase());
    assert.deepStrictEqual(movers.entries, [{ title: 'RETURNING', slug: 'returning', position: 3 }]);
    assert.strictEqual(movers.climbers.length, 0, 'a one-place move is below the noise threshold');
    assert.strictEqual(movers.exits.length, 0);
});

test('Unranked lists get entries/exits only; archive months are collected sorted', () => {
    const monthFiles = [
        [film('a', 'A')],
        [film('a', 'A'), film('b', 'B')],
        null,
        [film('c', 'C')]
    ];
    const history = historyForList({ jsonName: 'criterion.json', months: MONTHS, monthFiles });
    const movers = moversForList(history, (slug) => slug);
    assert.ok(!('climbers' in movers) && !('droppers' in movers), 'climbers are meaningless for unranked lists');
    assert.ok(movers.entries.length > 0 && movers.exits.length > 0);

    const dir = tmp();
    fs.mkdirSync(path.join(dir, '2026-10'));
    fs.mkdirSync(path.join(dir, '2026-08'));
    fs.writeFileSync(path.join(dir, 'README.md'), 'not a month');
    assert.deepStrictEqual(collectArchiveMonths(dir), ['2026-08', '2026-10']);
});

// ---------------------------------------------------------------
// add_list_from_url.mjs (list request validation)
// ---------------------------------------------------------------

test('insertScrapeLine appends after the last scrape_list line and is idempotent', () => {
    const yml = [
        '          scrape_list official/list/a/ ../../public/a.json',
        '          scrape_list official/list/b/ ../../public/b.json',
        '          seasonal_scrape_list "11 12" x/list/c/ ../../public/c.json',
        '          if [ ${#FAILED_LISTS[@]} -gt 0 ]; then'
    ].join('\n');
    const out = insertScrapeLine(yml, 'user/list/new-thing/', 'new-thing.json');
    const lines = out.split('\n');
    const idx = lines.findIndex(l => l.includes('new-thing'));
    assert.strictEqual(lines[idx], '          scrape_list user/list/new-thing/ ../../public/new-thing.json');
    assert.ok(lines[idx - 1].includes('scrape_list official/list/b/'), 'inserted after the last daily line');
    assert.strictEqual(insertScrapeLine(out, 'user/list/new-thing/', 'new-thing.json'), out, 'idempotent');
    // CRLF files keep their line endings
    const crlf = insertScrapeLine(yml.replace(/\n/g, '\r\n'), 'user/list/new-thing/', 'new-thing.json');
    assert.ok(crlf.split('\r\n').some(l => l === '          scrape_list user/list/new-thing/ ../../public/new-thing.json'));
});

test('estimateFilmCount uses the highest pagination page x 100', () => {
    const html = '<ul class="paginate-pageattr"><li><a href="/x/page/2/">2</a></li><li><a href="/x/page/51/">51</a></li></ul>';
    assert.strictEqual(estimateFilmCount(html), 5100);
    assert.strictEqual(estimateFilmCount('<div>no pagination</div>'), 100);
    assert.strictEqual(MAX_LIST_FILMS, 5000);
});

console.log(`\n🎉 All ${passedTests} derived product tests passed!\n`);