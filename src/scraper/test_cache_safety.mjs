import assert from 'assert';
import { normalizeSlug, isCacheStale } from './utils.mjs';
import { extractPostersFromHtml, isFilmBrowserSlug, csiUrlFor } from './fetch_list.mjs';
import { parseOfficialRss, classifyList, findNewItems, planLookups, mergeEntries, normalizeWantedSlug } from './discover_official_lists.mjs';
import { buildLegacyOutputs, subsetSizes, nominalSize, subsetOutputPath, subsetKind, selectSample, parseDailyJsonFiles, parseSeasonalJsonFiles, getSubsetSources } from './make_subsets.mjs';

console.log('\n🧪 Running Cache Safety & Zero-Omission Test Suite...\n');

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

// ----------------------------------------------------
// TEST 1: Catalog films (released, valid ID) are stable
// ----------------------------------------------------
test('Stable catalog film with valid TMDb ID is not marked stale', () => {
    const classicMovie = {
        title: 'The Godfather',
        release_year: '1972',
        clean_title: '/film/the-godfather/',
        adult: false,
        id: 238,
        imdb_id: 'tt0068646',
        cached_at: '2024-01-01T00:00:00.000Z'
    };

    assert.strictEqual(isCacheStale(classicMovie), false, 'Classic film with valid TMDb should not be stale');
});

// ----------------------------------------------------
// TEST 2: Missing TMDb ID (id === 0) MUST be refreshed
// ----------------------------------------------------
test('Film with missing TMDb ID (id === 0) is flagged for refresh', () => {
    const missingTmdb = {
        title: 'Some Indie Gem',
        release_year: '2023',
        clean_title: '/film/some-indie-gem/',
        adult: false,
        id: 0,
        imdb_id: 'tt1234567'
    };

    assert.strictEqual(isCacheStale(missingTmdb), true, 'Film with id: 0 must be flagged as stale to retry TMDb resolution');
});

// ----------------------------------------------------
// TEST 3: Tentative titles ("Untitled", "Project") MUST be refreshed
// ----------------------------------------------------
test('Film with tentative name ("Untitled", "Project", "TBA") is flagged for refresh', () => {
    const tentative1 = {
        title: 'Untitled Spider-Man Sequel',
        release_year: '2026',
        clean_title: '/film/spider-man-brand-new-day/',
        adult: false,
        id: 969681
    };

    const tentative2 = {
        title: 'Project Hail Mary',
        release_year: '2026',
        clean_title: '/film/project-hail-mary/',
        adult: false,
        id: 687163
    };

    assert.strictEqual(isCacheStale(tentative1), true, 'Untitled movie must be flagged for refresh');
    assert.strictEqual(isCacheStale(tentative2), true, 'Project movie must be flagged for refresh');
});

// ----------------------------------------------------
// TEST 4: Upcoming / Current year film TTL refresh (TTL >= 3 days)
// ----------------------------------------------------
test('Upcoming film older than 3 days is flagged for refresh to catch title/date changes', () => {
    const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString();
    const oneHourAgo = new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString();

    const upcomingOld = {
        title: 'Toy Story 5',
        release_year: '2026',
        clean_title: '/film/toy-story-5/',
        adult: false,
        id: 1084244,
        cached_at: fourDaysAgo
    };

    const upcomingFresh = {
        title: 'Toy Story 5',
        release_year: '2026',
        clean_title: '/film/toy-story-5/',
        adult: false,
        id: 1084244,
        cached_at: oneHourAgo
    };

    assert.strictEqual(isCacheStale(upcomingOld), true, 'Upcoming film older than 3 days should be refreshed');
    assert.strictEqual(isCacheStale(upcomingFresh), false, 'Upcoming film refreshed recently should be kept');
});

// ----------------------------------------------------
// TEST 5: ZERO-DROP GUARANTEE: Never omit new movies
// ----------------------------------------------------
test('Zero-Drop Guarantee: all Letterboxd slugs are preserved in exact order, even on fetch error', () => {
    const liveLetterboxdSlugs = [
        '/film/the-godfather/',
        '/film/brand-new-unseen-film-2026/',
        '/film/parasite-2019/',
        '/film/network-error-film/',
        '/film/renamed-movie-slug/'
    ];

    const mockExistingMap = new Map([
        ['the-godfather', { title: 'The Godfather', release_year: '1972', clean_title: '/film/the-godfather/', id: 238 }],
        ['parasite-2019', { title: 'Parasite', release_year: '2019', clean_title: '/film/parasite-2019/', id: 496243 }],
        ['renamed-movie-slug', { title: 'Old Tentative Title (Untitled Project)', release_year: '2026', clean_title: '/film/renamed-movie-slug/', id: 9999 }]
    ]);

    const mockMovieCache = {};

    // 1. Identification step
    const toFetchSlugs = [];
    for (const slug of liveLetterboxdSlugs) {
        const norm = normalizeSlug(slug);
        const movie = mockExistingMap.get(norm) || mockMovieCache[norm];
        if (!movie || isCacheStale(movie)) {
            toFetchSlugs.push(slug);
        }
    }

    assert.deepStrictEqual(toFetchSlugs, [
        '/film/brand-new-unseen-film-2026/', // brand new movie
        '/film/network-error-film/',         // brand new movie
        '/film/renamed-movie-slug/'          // tentative title needs refresh!
    ], 'Correctly identified new and stale movies requiring fetch');

    // 2. Simulate fetch results (one succeeds, one fails with null, one is renamed)
    const simulatedFetches = {
        '/film/brand-new-unseen-film-2026/': { name: 'Brand New Film', published: '2026', tmdb: 77777, imdb: 'tt77777' },
        '/film/network-error-film/': null, // simulation of network error / 404
        '/film/renamed-movie-slug/': { name: 'Official Official Title', published: '2026', tmdb: 9999, imdb: 'tt9999' } // name changed!
    };

    for (const slug of toFetchSlugs) {
        const detail = simulatedFetches[slug];
        if (detail) {
            const norm = normalizeSlug(slug);
            const record = {
                title: detail.name,
                release_year: detail.published || '',
                clean_title: slug,
                adult: false,
                id: detail.tmdb || 0,
                imdb_id: detail.imdb || null,
                cached_at: new Date().toISOString()
            };
            mockMovieCache[norm] = record;
            mockExistingMap.set(norm, record);
        }
    }

    // 3. Assemble radarrData using the Zero-Drop Guarantee assembly logic
    const radarrData = [];
    for (const slug of liveLetterboxdSlugs) {
        const norm = normalizeSlug(slug);
        const movie = mockExistingMap.get(norm) || mockMovieCache[norm];
        if (movie && movie.title) {
            radarrData.push({
                title: movie.title,
                release_year: movie.release_year || '',
                clean_title: movie.clean_title,
                adult: false,
                id: movie.id || 0,
                ...(movie.imdb_id ? { imdb_id: movie.imdb_id } : {})
            });
        } else {
            // ZERO-DROP GUARANTEE Fallback
            const fallbackTitle = norm
                .split('-')
                .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                .join(' ');
            radarrData.push({
                title: fallbackTitle,
                release_year: '',
                clean_title: slug,
                adult: false,
                id: 0
            });
        }
    }

    // Verify lengths match EXACTLY
    assert.strictEqual(radarrData.length, liveLetterboxdSlugs.length, 'Output length MUST strictly match input slugs length');

    // Verify ordering is 100% preserved
    assert.strictEqual(radarrData[0].title, 'The Godfather');
    assert.strictEqual(radarrData[1].title, 'Brand New Film');
    assert.strictEqual(radarrData[1].id, 77777);
    assert.strictEqual(radarrData[2].title, 'Parasite');

    // Verify network-failed film was NOT dropped
    assert.strictEqual(radarrData[3].title, 'Network Error Film', 'Failed fetch should fallback to humanized slug title');
    assert.strictEqual(radarrData[3].clean_title, '/film/network-error-film/');
    assert.strictEqual(radarrData[3].id, 0);

    // Verify renamed film got its updated official title!
    assert.strictEqual(radarrData[4].title, 'Official Official Title', 'Renamed movie must receive updated title');
});

// ----------------------------------------------------
// TEST 6: Watchlist HTML grid markup parsing
// ----------------------------------------------------
test('Watchlist parsing: accurately extracts slugs from Letterboxd watchlist grid markup (li.griditem)', () => {
    const mockWatchlistHtml = `
        <div class="site-body">
            <div class="poster-grid">
                <ul class="grid -p125 -scaled128">
                    <li class="griditem">
                        <div class="react-component" data-component-class="LazyPoster" data-target-link="/film/the-witch-2015/">
                            <div class="poster film-poster"></div>
                        </div>
                    </li>
                    <li class="griditem">
                        <div class="react-component" data-component-class="LazyPoster" data-target-link="/film/the-lighthouse-2019/">
                            <div class="poster film-poster"></div>
                        </div>
                    </li>
                    <li class="griditem">
                        <div class="react-component" data-component-class="LazyPoster" data-target-link="/film/werwulf/">
                            <div class="poster film-poster"></div>
                        </div>
                    </li>
                </ul>
            </div>
            <div class="paginate-nextprev">
                <a class="next" href="/sternpaul/watchlist/page/2/">Older</a>
            </div>
        </div>
    `;

    const result = extractPostersFromHtml(mockWatchlistHtml);
    assert.strictEqual(result.posters.length, 3, 'Should extract all 3 posters from watchlist grid');
    assert.deepStrictEqual(result.posters, [
        '/film/the-witch-2015/',
        '/film/the-lighthouse-2019/',
        '/film/werwulf/'
    ]);
    assert.strictEqual(result.nextPage, 2, 'Should extract page 2 next pagination link');
});

// ----------------------------------------------------
// TEST 7: Regular list parsing & Sidebar/Footer preview exclusion
// ----------------------------------------------------
test('Regular list parsing: extracts main list items and ignores sidebar/footer preview widgets', () => {
    const mockListHtml = `
        <div class="site-body">
            <ul class="poster-list -p125">
                <li class="posteritem numbered-list-item">
                    <div class="react-component" data-component-class="LazyPoster" data-target-link="/film/psycho/"></div>
                </li>
                <li class="posteritem numbered-list-item">
                    <div class="react-component" data-component-class="LazyPoster" data-target-link="/film/the-shining/"></div>
                </li>
            </ul>
            <aside class="sidebar">
                <a class="poster-list-link">
                    <ul class="posterlist">
                        <li class="posteritem">
                            <div class="react-component" data-component-class="LazyPoster" data-target-link="/"></div>
                        </li>
                    </ul>
                </a>
            </aside>
        </div>
    `;

    const result = extractPostersFromHtml(mockListHtml);
    assert.strictEqual(result.posters.length, 2, 'Should extract exactly 2 main list items and ignore sidebar preview item');
    assert.deepStrictEqual(result.posters, [
        '/film/psycho/',
        '/film/the-shining/'
    ]);
});

// ----------------------------------------------------
// TEST 8: Film browser (home page trending) fragment URLs
// ----------------------------------------------------
test('Film browser slugs map to /csi/ fragment URLs and are detected', () => {
    assert.strictEqual(isFilmBrowserSlug('films/popular/this/week/'), true);
    assert.strictEqual(isFilmBrowserSlug('official/list/letterboxds-top-500-films/'), false);
    assert.strictEqual(
        csiUrlFor('films/popular/this/week/', 1),
        'https://letterboxd.com/csi/films/films-browser-list/popular/this/week/?esiAllowFilters=true'
    );
    assert.strictEqual(
        csiUrlFor('films/popular/this/week/', 2),
        'https://letterboxd.com/csi/films/films-browser-list/popular/this/week/page/2/?esiAllowFilters=true'
    );
});

// ----------------------------------------------------
// Smaller versions (halves/quarters) of ranked lists
// ----------------------------------------------------
test('Subset sizes: a half and a quarter (100 -> 50/25, 500 -> 250/125, 250 -> 125/60)', () => {
    assert.deepStrictEqual(subsetSizes(100), [50, 25]);
    assert.deepStrictEqual(subsetSizes(500), [250, 125, 60]);
    assert.deepStrictEqual(subsetSizes(1000), [500, 250, 125]);
    assert.deepStrictEqual(subsetSizes(250), [125, 60, 30]);
});

test('Subset sizes: a 50-film list gets only a half (25); lists under 50 get nothing', () => {
    assert.deepStrictEqual(subsetSizes(50), [25]);
    assert.deepStrictEqual(subsetSizes(49), []);
    assert.deepStrictEqual(subsetSizes(0), []);
});

test('Nominal size comes from the file name, so a list at 249 films keeps stable file names', () => {
    assert.strictEqual(nominalSize('top-250-war-films.json', 249), 250);
    assert.strictEqual(nominalSize('the-bfi-100-british-films.json', 100), 100);
});

test('Nominal size snaps to clean tiers for lists without "top-N" in the name', () => {
    assert.strictEqual(nominalSize('empire-500-greatest-movies-of-all-time-2008.json', 500), 500);
    assert.strictEqual(nominalSize('criterion.json', 1107), 1000);
    assert.strictEqual(nominalSize('anxiety-inducing-cinema.json', 217), 200);
    assert.strictEqual(nominalSize('the-life-of-the-mind.json', 187), 150);
    assert.strictEqual(nominalSize('2013-highest-rated-films.json', 50), 50);
    assert.strictEqual(nominalSize('small-list.json', 30), 0);
});

test('Subset output paths: size folder, legacy top-50 paths preserved', () => {
    assert.strictEqual(subsetOutputPath('top-250-war-films.json', 125), 'top-125/top-250-war-films-top125.json');
    assert.strictEqual(subsetOutputPath('top-100-french-films.json', 50), 'top-100-french-films-top50.json');
    assert.strictEqual(subsetOutputPath('top-100-french-films.json', 25), 'top-25/top-100-french-films-top25.json');
});

test('Subset sources: daily lists plus every official/manually scraped list, tags skipped', () => {
    const yml = '          scrape_list official/list/a/ ../../public/a.json';
    const official = [
        { jsonName: 'b.json', trueSlug: 'official/list/b/' },
        { jsonName: 'a.json', trueSlug: 'official/list/a/' },
        { jsonName: 'tag.json', trueSlug: 'tag' },
        { name: 'no json file' }
    ];
    assert.deepStrictEqual([...getSubsetSources(yml, official)].sort(), ['a.json', 'b.json']);
});

test('Unranked lists get samples, everything else gets top cuts', () => {
    assert.strictEqual(subsetKind('criterion.json'), 'sample');
    assert.strictEqual(subsetKind('oscar-winning-films-best-picture.json'), 'sample');
    assert.strictEqual(subsetKind('top-250-war-films.json'), 'top');
    assert.strictEqual(subsetOutputPath('criterion.json', 500, 'sample'), 'sample-500/criterion-sample500.json');
});

test('Samples are stable, keep list order, and a smaller sample is part of a bigger one', () => {
    const films = Array.from({ length: 200 }, (_, i) => ({ title: 'Film ' + i, clean_title: '/film/film-' + i + '/' }));
    const s50 = selectSample(films, 50);
    const s25 = selectSample(films, 25);
    assert.strictEqual(s50.length, 50);
    assert.deepStrictEqual(selectSample(films, 50), s50, 'same input gives the same sample');
    assert.deepStrictEqual(s50.map(f => films.indexOf(f)), [...s50.map(f => films.indexOf(f))].sort((a, b) => a - b), 'list order kept');
    assert.ok(s25.every(f => s50.includes(f)), 'sample of 25 is a subset of the sample of 50');
    // dropping a film that was not picked does not change the sample
    const unpicked = films.find(f => !s50.includes(f));
    assert.deepStrictEqual(selectSample(films.filter(f => f !== unpicked), 50), s50);
});

test('Official feed discovery: parses the RSS, ignores known lists and classifies new ones', () => {
    const xml = `<?xml version="1.0"?><rss><channel><title>Official Lists</title><link>https://letterboxd.com/official/</link>
        <item><title>Top 50 Catalan Films</title><link>https://letterboxd.com/official/list/top-50-catalan-films/</link></item>
        <item><title>Letterboxd&#039;s Top 500 Films</title><link>https://letterboxd.com/official/list/letterboxds-top-500-films/</link></item>
        </channel></rss>`;
    const items = parseOfficialRss(xml);
    assert.deepStrictEqual(items.map(i => i.slug), ['official/list/top-50-catalan-films/', 'official/list/letterboxds-top-500-films/']);
    assert.strictEqual(items[1].title, "Letterboxd's Top 500 Films");
    assert.deepStrictEqual(findNewItems(items, ['official/list/letterboxds-top-500-films/']).map(i => i.title), ['Top 50 Catalan Films']);

    assert.deepStrictEqual(classifyList('December Leaderboard: Most Anticipated Movies of 2026'), { category: 'Most Anticipated Leaderboard', name: '2026 December (Most Anticipated)' });
    assert.deepStrictEqual(classifyList('November Report 2026: Top 25 films of the year so far'), { category: 'Top Films Report', name: '2026 November' });
    assert.deepStrictEqual(classifyList('Top 1,000 Horror Films on Halloween 2026'), { category: 'Archived Lists', name: 'Top Horror Films on Halloween 2026' });
    assert.strictEqual(classifyList('Top 250 Swedish Films').category, 'By Country & Region');
    assert.strictEqual(classifyList('Top 250 Horror Films').category, 'New Official Lists');
});

test('A renamed/upgraded list replaces its old entry and keeps the old file name as a legacy output', () => {
    const old = { category: 'By Country & Region', name: 'Top 100 Swedish Films', shortUrl: 'https://boxd.it/PA0ic', trueSlug: 'official/list/top-100-swedish-films/', jsonName: 'top-100-swedish-films.json' };
    const other = { category: 'Core Lists', name: 'Other', shortUrl: 'https://boxd.it/other', trueSlug: 'official/list/other/', jsonName: 'other.json' };
    const upgraded = { category: 'New Official Lists', name: 'Top 250 Swedish Films', shortUrl: 'https://boxd.it/PA0ic', trueSlug: 'official/list/top-250-swedish-films/', jsonName: 'top-250-swedish-films.json' };
    const brandNew = { category: 'New Official Lists', name: 'Top 50 Catalan Films', shortUrl: 'https://boxd.it/new', trueSlug: 'official/list/top-50-catalan-films/', jsonName: 'top-50-catalan-films.json' };
    const { merged, renamed } = mergeEntries([old, other], [upgraded, brandNew]);
    assert.deepStrictEqual(merged.map(l => l.name), ['Top 250 Swedish Films', 'Other', 'Top 50 Catalan Films']);
    assert.strictEqual(merged[0].category, 'By Country & Region', 'keeps the category of the entry it replaces');
    assert.strictEqual(merged[0].replaces, 'top-100-swedish-films.json');
    assert.deepStrictEqual(renamed, [{ from: 'Top 100 Swedish Films', to: 'Top 250 Swedish Films' }]);
    const legacy = buildLegacyOutputs(merged);
    assert.strictEqual(legacy['top-250-swedish-films.json'][100], 'top-100-swedish-films.json');
    assert.strictEqual(legacy['top-100-french-films.json'][50], 'top-100-french-films-top50.json', 'built-in legacy outputs stay');
    assert.strictEqual(subsetOutputPath('top-250-swedish-films.json', 100, 'top', legacy), 'top-100-swedish-films.json');
});

test('Monthly backfill only looks up months that are missing', () => {
    const now = new Date(2026, 11, 9); // 9 Dec 2026
    const have = ['2026 September (Most Anticipated)', '2026 December'];
    const lookups = planLookups(now, have, true);
    assert.ok(!lookups.some(l => l.kind.name(l.month, l.year) === '2026 September (Most Anticipated)'));
    assert.ok(lookups.some(l => l.kind.name(l.month, l.year) === '2026 December (Most Anticipated)'));
    assert.ok(!lookups.some(l => l.kind.name(l.month, l.year) === '2026 December'));
});

test('Daily list detection understands both scrape_list and node fetch_list.mjs lines', () => {
    const yml = [
        '          scrape_list official/list/a/ ../../public/a.json',
        '          node fetch_list.mjs official/list/b/ ../../public/b.json 50',
        '          node notify_discord.mjs'
    ].join('\n');
    assert.deepStrictEqual([...parseDailyJsonFiles(yml)], ['a.json', 'b.json']);
});

test('Seasonal lines are excluded from daily detection and parsed separately', () => {
    const yml = [
        '          scrape_list official/list/a/ ../../public/a.json',
        '          seasonal_scrape_list "11 12" ligairi/list/101-best-christmas-movies-ranked/ ../../public/christmas-films-ranked.json',
        '          seasonal_scrape_list "09 10" tiff_net/list/peoples-choice-award-winners/ ../../public/tiff-peoples-choice-award-winners.json',
        '          node notify_discord.mjs'
    ].join('\n');
    assert.deepStrictEqual([...parseDailyJsonFiles(yml)], ['a.json'], 'seasonal lines are not daily');
    const seasonal = parseSeasonalJsonFiles(yml);
    assert.deepStrictEqual(seasonal.get('christmas-films-ranked.json'), ['11', '12']);
    assert.deepStrictEqual(seasonal.get('tiff-peoples-choice-award-winners.json'), ['09', '10']);
    assert.strictEqual(seasonal.has('a.json'), false);
});

test('classifyList sorts yearly roundups into Year in Review', () => {
    assert.deepStrictEqual(classifyList('2026 Highest Rated Films'), { category: 'Year in Review', name: '2026 Highest Rated Films' });
    assert.deepStrictEqual(classifyList('2025 Highest Rated Horror Films'), { category: 'Year in Review', name: '2025 Highest Rated Horror Films' });
    assert.notStrictEqual(classifyList('Top 250 Comedy Films').category, 'Year in Review', 'a genre list is not a year-in-review list');
    assert.notStrictEqual(classifyList('Top 250 Films of the 2020s').category, 'Year in Review', 'a decade list stays By Decade');
});

test('normalizeWantedSlug accepts official names, official slugs and community slugs', () => {
    assert.strictEqual(normalizeWantedSlug('top-100-hong-kong-films'), 'official/list/top-100-hong-kong-films/');
    assert.strictEqual(normalizeWantedSlug('official/list/top-100-hong-kong-films/'), 'official/list/top-100-hong-kong-films/');
    assert.strictEqual(normalizeWantedSlug('gubarenko/list/the-bfi-100-british-films/'), 'gubarenko/list/the-bfi-100-british-films/');
    assert.strictEqual(
        normalizeWantedSlug('https://letterboxd.com/tiff_net/list/peoples-choice-award-winners/'),
        'tiff_net/list/peoples-choice-award-winners/'
    );
});

console.log(`\n🎉 All ${passedTests} tests passed successfully!\n`);
