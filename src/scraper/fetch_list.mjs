import * as cheerio from 'cheerio';
import pLimit from 'p-limit';
import fs from 'fs';
import path from 'path';

import { execFile } from 'child_process';
import { fileURLToPath } from 'url';
import {
    getMovieDetail,
    fetchWithRetry,
    createCookieJar,
    LETTERBOXD_ORIGIN,
    NEXT_PAGE_REGEX,
    DEFAULT_HEADERS,
    normalizeSlug,
    loadMovieCache,
    saveMovieCache,
    isCacheStale
} from './utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const lastScrapedPath = path.join(__dirname, 'last_scraped.json');

const isMain = Boolean(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]));

export function extractPostersFromHtml(html) {
    const $ = cheerio.load(html);
    const posters = [];

    // Target the actual list or grid container to prevent picking up 5 thumbnail posters from the "Related/Similar Lists" footer
    // Letterboxd standard lists use ul.poster-list or ul.js-list-entries with li.posteritem or .poster-container
    // Letterboxd watchlists and user grids use .poster-grid or ul.grid with li.griditem
    const listContainer = $('ul.poster-list, .poster-grid, ul.grid, ul.js-list-entries');
    const items = listContainer.length
        ? listContainer.find('li.posteritem, li.griditem, .poster-container')
        : $('.posteritem, .griditem');

    items.each((_, el) => {
        // Exclude sidebar widgets or related list preview thumbnails
        if ($(el).closest('aside, .sidebar, .poster-list-link, ul.posterlist').length > 0) {
            return;
        }

        let finalSlug = $(el).find('[data-target-link]').attr('data-target-link') ||
                        $(el).attr('data-target-link') ||
                        $(el).find('[data-item-link]').attr('data-item-link') ||
                        $(el).attr('data-item-link') ||
                        $(el).find('.film-poster').attr('data-target-link') ||
                        $(el).find('[data-film-slug]').attr('data-film-slug');

        if (!finalSlug) {
            finalSlug = $(el).find('a[href^="/film/"]').attr('href');
        }

        if (finalSlug && typeof finalSlug === 'string') {
            const trimmed = finalSlug.trim();
            // Strictly accept only valid film slugs (e.g. /film/knives-out-2019/) and ignore '/' or related list previews
            if (trimmed.startsWith('/film/') && trimmed !== '/film/' && trimmed.length > 6) {
                posters.push(trimmed);
            }
        }
    });

    const nextLink = $('.paginate-nextprev .next').attr('href');
    let nextPage = null;
    if (nextLink) {
        const match = nextLink.match(NEXT_PAGE_REGEX);
        if (match && match[1]) {
            nextPage = parseInt(match[1], 10);
        }
    }

    return { posters, nextPage };
}

// Film browser pages (e.g. /films/popular/) are JS shells: the poster grid is
// lazy-loaded from a /csi/ fragment referenced by the .js-csi placeholder.
export function extractCsiDataSrc(html) {
    const $ = cheerio.load(html);
    return $('.js-csi[data-src*="films-browser-list"]').attr('data-src') || null;
}

// Direct /csi/ fragment URL for a film browser page.
export function csiUrlFor(cleanSlug, page) {
    // /films/popular/this/week/page/2/ -> /csi/films/films-browser-list/popular/this/week/page/2/
    const base = cleanSlug.replace(/\/+$/, '').replace(/^films\//, '');
    const path = page > 1 ? `${base}/page/${page}/` : `${base}/`;
    return `${LETTERBOXD_ORIGIN}csi/films/films-browser-list/${path}?esiAllowFilters=true`;
}

// Browser-grade headers for the /csi/ fragment request, mimicking the XHR the
// Letterboxd frontend itself makes. No cookies are needed for this endpoint.
const CSI_HEADERS = {
    'Accept': '*/*',
    'Accept-Language': 'en-US,en;q=0.9',
    'X-Requested-With': 'XMLHttpRequest',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'same-origin',
    'sec-ch-ua': '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"'
};

// The /films/ and /csi/ paths are Cloudflare-challenged for Node's TLS
// fingerprint on datacenter IPs, while curl's fingerprint passes. So when the
// axios attempt fails, retry the fragment through the curl binary.
function curlGet(url, referer) {
    return new Promise((resolve, reject) => {
        const args = ['-s', '-m', '30', '--compressed', '-w', '\n%{http_code}'];
        for (const [k, v] of Object.entries(CSI_HEADERS)) args.push('-H', `${k}: ${v}`);
        args.push('-H', `Referer: ${referer}`, '-A', DEFAULT_HEADERS['User-Agent'], url);
        execFile('curl', args, { maxBuffer: 64 * 1024 * 1024 }, (err, stdout) => {
            if (err) return reject(err);
            const idx = stdout.lastIndexOf('\n');
            const code = parseInt(stdout.slice(idx + 1), 10);
            if (!code || code < 200 || code >= 300) {
                return reject(new Error(`curl got HTTP ${code || 'unknown'} for ${url}`));
            }
            resolve(stdout.slice(0, idx));
        });
    });
}

async function fetchCsiFragment(csiUrl, referer, cookieJar) {
    console.log(`Fetching CSI fragment: ${csiUrl}`);
    try {
        const fragment = await fetchWithRetry(csiUrl, {
            cookieJar,
            headers: { ...CSI_HEADERS, 'Referer': referer }
        }, 4);
        return extractPostersFromHtml(fragment.data);
    } catch (err) {
        console.warn(`axios failed for CSI fragment (${err.message}); retrying via curl`);
        const html = await curlGet(csiUrl, referer);
        return extractPostersFromHtml(html);
    }
}

async function fetchListPaginated(cleanSlug, page, cookieJar) {
    // Page 1 is the bare URL (page/1/ just redirects to it); later pages append page/N/
    const url = `${LETTERBOXD_ORIGIN}${cleanSlug}${page > 1 ? `page/${page}/` : ''}`;
    const isFilmBrowser = cleanSlug.startsWith('films/');

    // Film browser pages (/films/...) are JS shells; their poster grid is served
    // by the /csi/ fragment endpoint, so go straight there.
    if (isFilmBrowser) {
        try {
            return await fetchCsiFragment(csiUrlFor(cleanSlug, page), url, cookieJar);
        } catch (err) {
            console.warn(`CSI fragment failed (${err.message}); falling back to shell page ${url}`);
        }
    }

    console.log(`Fetching list page: ${url}`);

    try {
        const { data } = await fetchWithRetry(url, { cookieJar }, 4);

        // Productions-browser page: follow the /csi/ fragment referenced by the placeholder
        const csiSrc = extractCsiDataSrc(data);
        if (csiSrc) {
            return await fetchCsiFragment(new URL(csiSrc, LETTERBOXD_ORIGIN).href, url, cookieJar);
        }

        return extractPostersFromHtml(data);
    } catch (err) {
        // Shell page challenged (e.g. Cloudflare on CI runners): the /csi/ fragment
        // may still answer, so try it directly as a fallback.
        if (isFilmBrowser || cookieJar.header()) {
            const csiUrl = csiUrlFor(cleanSlug, page);
            console.warn(`Page fetch failed (${err.message}); retrying via CSI fragment ${csiUrl}`);
            try {
                return await fetchCsiFragment(csiUrl, url, cookieJar);
            } catch (csiErr) {
                console.error(`CSI fragment also failed for page ${page}:`, csiErr.message);
            }
        }
        console.error(`Error fetching list page ${page}:`, err.message);
        throw err;
    }
}

async function main(listSlug, outputFile, limitArg) {
    // Ensure slug starts and ends with a slash if needed
    const cleanListSlug = listSlug.replace(/^\//, '');
    console.log(`Starting to scrape list: ${cleanListSlug}`);
    const slugs = [];
    const cookieJar = createCookieJar();
    let next = 1;

    while (next) {
        const result = await fetchListPaginated(cleanListSlug, next, cookieJar);
        slugs.push(...result.posters);
        
        // If we hit or exceed our limit, we can stop paginating early
        if (!isNaN(limitArg) && limitArg > 0 && slugs.length >= limitArg) {
            break;
        }
        
        next = result.nextPage;
        if (next) {
            // Polite pacing between list page requests
            await new Promise(r => setTimeout(r, 200));
        }
    }
    
    // Trim the list down to exactly the limit before fetching heavy details
    if (!isNaN(limitArg) && limitArg > 0) {
        slugs.splice(limitArg);
    }
    
    // --- LOAD EXISTING DATA & SHARED CACHE ---
    let existingData = [];
    if (fs.existsSync(outputFile)) {
        try {
            existingData = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
        } catch (e) {}
    }
    
    const existingMap = new Map();
    for (const m of existingData) {
        if (m && m.clean_title) {
            existingMap.set(normalizeSlug(m.clean_title), m);
        }
    }

    const movieCache = loadMovieCache();
    let cacheUpdated = false;

    // Identify slugs that are missing from cache or need fresh verification (e.g. new, missing TMDb, tentative name)
    const toFetchSlugs = [];
    for (const slug of slugs) {
        const norm = normalizeSlug(slug);
        const inExisting = existingMap.get(norm);
        const inCache = movieCache[norm];
        const movie = (inExisting || inCache) ? { ...(inExisting || {}), ...(inCache || {}) } : null;

        if (!movie || isCacheStale(movie)) {
            toFetchSlugs.push(slug);
        }
    }

    const cachedCount = slugs.length - toFetchSlugs.length;
    if (toFetchSlugs.length > 0) {
        console.log(`Found ${slugs.length} movies (${cachedCount} cached, ${toFetchSlugs.length} new/refreshed). Fetching details...`);
        const limit = pLimit(3);
        await Promise.all(
            toFetchSlugs.map(slug => limit(async () => {
                const detail = await getMovieDetail(slug);
                await new Promise(r => setTimeout(r, 250)); // Rate limit pause
                if (detail) {
                    const norm = normalizeSlug(slug);
                    const tmdbId = detail.tmdb ? parseInt(detail.tmdb, 10) : 0;
                    const record = {
                        title: detail.name,
                        release_year: detail.published || '',
                        clean_title: slug.startsWith('/') ? slug : `/${slug}`,
                        adult: false,
                        id: tmdbId,
                        imdb_id: detail.imdb || null,
                        cached_at: new Date().toISOString()
                    };
                    movieCache[norm] = record;
                    existingMap.set(norm, record);
                    cacheUpdated = true;
                }
            }))
        );
        
        if (cacheUpdated) {
            saveMovieCache(movieCache);
        }
    } else {
        console.log(`Found ${slugs.length} movies (all ${slugs.length} loaded from cache).`);
    }

    // Build the radarrData array preserving original list order
    // ZERO-DROP GUARANTEE: Every valid film slug from Letterboxd will have an entry in radarrData
    const radarrData = [];
    for (const slug of slugs) {
        if (!slug || typeof slug !== 'string' || !slug.startsWith('/film/') || slug === '/film/') {
            continue;
        }

        const norm = normalizeSlug(slug);
        const movie = existingMap.get(norm) || movieCache[norm];
        if (movie && movie.title) {
            const formattedSlug = movie.clean_title
                ? (movie.clean_title.startsWith('/') ? movie.clean_title : `/${movie.clean_title}`)
                : (slug.startsWith('/') ? slug : `/${slug}`);

            const payload = {
                title: movie.title,
                release_year: movie.release_year || '',
                clean_title: formattedSlug,
                adult: false,
                id: movie.id !== undefined ? (parseInt(movie.id, 10) || 0) : 0
            };
            if (movie.imdb_id) {
                payload.imdb_id = movie.imdb_id;
            }
            radarrData.push(payload);
        } else if (norm && norm.length > 0) {
            // Fallback so no real movie is ever omitted, even if Letterboxd network fails
            const fallbackTitle = norm
                .split('-')
                .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                .join(' ');
            radarrData.push({
                title: fallbackTitle,
                release_year: '',
                clean_title: slug.startsWith('/') ? slug : `/${slug}`,
                adult: false,
                id: 0
            });
        }
    }
    
    const outDir = path.dirname(outputFile);
    if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
    }
    
    // --- DIFF LOGIC FOR DISCORD NOTIFICATION ---
    const existingSlugSet = new Set(existingData.map(m => normalizeSlug(m.clean_title)));
    const newSlugSet = new Set(radarrData.map(m => normalizeSlug(m.clean_title)));

    const added = radarrData.filter(m => !existingSlugSet.has(normalizeSlug(m.clean_title)));
    const removed = existingData.filter(m => !newSlugSet.has(normalizeSlug(m.clean_title)));
    
    const summaryPath = path.join(process.cwd(), 'summary.json');
    let summary = {};
    if (fs.existsSync(summaryPath)) {
        try { summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8')); } catch (e) {}
    }
    summary[cleanListSlug || listSlug] = {
        added: added.map(m => m.title),
        removed: removed.map(m => m.title),
        total: radarrData.length
    };
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
    // ---------------------------------------------
    
    fs.writeFileSync(outputFile, JSON.stringify(radarrData, null, 2));
    console.log(`Successfully wrote ${radarrData.length} entries to ${outputFile}`);

    // --- UPDATE LAST SCRAPED & UPDATED MANIFEST ---
    try {
        const jsonBasename = path.basename(outputFile);
        const today = new Date().toISOString().split('T')[0];
        let manifest = {};
        if (fs.existsSync(lastScrapedPath)) {
            manifest = JSON.parse(fs.readFileSync(lastScrapedPath, 'utf8'));
        }
        const hasChanges = (added.length > 0 || removed.length > 0 || !existingData.length);
        let listMeta = manifest[jsonBasename];
        if (!listMeta || typeof listMeta === 'string') {
            listMeta = {
                last_scraped: today,
                last_updated: (typeof listMeta === 'string' ? listMeta : today)
            };
        }
        listMeta.last_scraped = today;
        if (hasChanges) {
            listMeta.last_updated = today;
        }
        manifest[jsonBasename] = listMeta;
        fs.writeFileSync(lastScrapedPath, JSON.stringify(manifest, null, 2));
    } catch (e) {
        console.warn('Could not update last_scraped.json:', e.message);
    }
}

if (isMain) {
    const listSlug = process.argv[2];
    const outputFile = process.argv[3];
    const limitArg = parseInt(process.argv[4], 10);

    if (!listSlug || !outputFile) {
        console.error('Usage: node fetch_list.mjs <listSlug> <outputFile> [limit]');
        process.exit(1);
    }

    main(listSlug, outputFile, limitArg).catch(err => {
        console.error(err);
        process.exit(1);
    });
}
