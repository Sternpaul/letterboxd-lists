// Letterboxd Radarr Lists — site logic (vanilla JS, no build step).
//
// Four views routed by query string (works on static GitHub Pages, no 404s):
//   ./            the directory of all lists (search / filter / copy URLs)
//   ?list=<json>  per-list detail: the films, external links, endpoints, movement badges
//   ?film=<slug>  "which lists contain this film?" (lazy-loads the film index shards)
//   ?movers       the newest monthly movers digest from public/rank-history/movers/
//
// Every derived-data view degrades gracefully when its data file is missing (404 → note, no error).

'use strict';

const RAW_BASE = 'https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/master/public/';
const JSDELIVR_BASE = 'https://cdn.jsdelivr.net/gh/Sternpaul/letterboxd-lists@master/public/';

const $ = (id) => document.getElementById(id);
let lists = [];
let listsByJson = new Map();

// --- tiny fetch cache (Map url -> Promise<json|null>; 404/missing -> null) ---
const fetchCache = new Map();
function fetchJson(url) {
    if (!fetchCache.has(url)) {
        fetchCache.set(url, fetch(url)
            .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
            .catch(() => null));
    }
    return fetchCache.get(url);
}

function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.assign(node, props);
    for (const c of children) node.append(c);
    return node;
}

/** Copy-to-clipboard button with polite feedback. */
function copyButton(label, url, title) {
    const btn = el('button', { type: 'button', textContent: label, title: title || `Copy ${url}` });
    btn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(url);
            btn.textContent = 'Copied ✓';
        } catch (e) {
            btn.textContent = 'Copy failed';
        }
        setTimeout(() => { btn.textContent = label; }, 1500);
    });
    return btn;
}

function badge(status) {
    return el('span', {
        className: 'badge ' + status,
        textContent: status === 'daily' ? 'DAILY' : status === 'seasonal' ? 'SEASONAL' : 'ARCHIVED'
    });
}

const pagesUrl = (json) => new URL(`public/${json}`, location.href).href;

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------

function route() {
    const params = new URLSearchParams(location.search);
    if (params.has('list')) return { view: 'list', json: params.get('list') };
    if (params.has('film')) return { view: 'film', slug: params.get('film') };
    if (params.has('movers') || params.has('mover')) return { view: 'movers' };
    return { view: 'directory' };
}

function navigate(href) {
    history.pushState({}, '', href);
    render();
}

function setView(name) {
    for (const id of ['view-directory', 'view-list', 'view-film', 'view-movers']) {
        $(id).hidden = (id !== `view-${name}`);
    }
    for (const a of document.querySelectorAll('[data-nav]')) {
        if (a.dataset.nav === name) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
    }
}

function render() {
    const r = route();
    setView(r.view);
    if (r.view === 'directory') {
        document.title = 'Letterboxd Radarr Lists';
        renderDirectory();
    } else if (r.view === 'list') {
        renderListDetail(r.json);
    } else if (r.view === 'film') {
        renderFilm(r.slug);
    } else {
        renderMovers();
    }
}

// ---------------------------------------------------------------------------
// Directory view
// ---------------------------------------------------------------------------

function renderDirectory() {
    const q = $('search').value.trim().toLowerCase();
    const cat = $('category').value;
    const status = $('status').value;
    const shown = lists.filter(l =>
        (!cat || l.category === cat) &&
        (!status || l.status === status) &&
        (!q || l.name.toLowerCase().includes(q) || l.json.toLowerCase().includes(q))
    );

    $('count').textContent = `${shown.length} of ${lists.length} lists`;
    const root = $('lists');
    root.replaceChildren();
    if (!shown.length) {
        root.append(el('p', { className: 'empty', textContent: 'No lists match your filters.' }));
        return;
    }

    let current = null;
    for (const l of shown) {
        if (l.category !== current) {
            current = l.category;
            root.append(el('h2', { className: 'category', textContent: current }));
        }
        const meta = [];
        if (l.total != null) meta.push(`${l.total} films`);
        if (l.lastUpdated && l.lastUpdated !== '-') meta.push(`updated ${l.lastUpdated}`);

        const links = el('div', { className: 'links' }, [
            el('a', { href: `?list=${encodeURIComponent(l.json)}`, textContent: 'Details' }),
            el('a', { href: `public/${l.json}`, target: '_blank', rel: 'noopener', textContent: 'View JSON' }),
            copyButton('Copy URL', RAW_BASE + l.json, 'Copy the raw JSON URL for Radarr')
        ]);
        if (l.letterboxd) {
            links.prepend(el('a', { href: l.letterboxd, target: '_blank', rel: 'noopener', textContent: 'Letterboxd' }));
        }

        const info = el('div', {}, [
            el('a', { className: 'name', href: `?list=${encodeURIComponent(l.json)}`, textContent: l.name }),
            badge(l.status),
            el('div', { className: 'meta', textContent: meta.join(' · ') })
        ]);
        if (l.smaller && l.smaller.length) {
            const variants = el('div', { className: 'variants' }, [el('span', { textContent: 'Smaller versions:' })]);
            for (const v of l.smaller) {
                variants.append(el('span', {}, [
                    `${v.kind === 'sample' ? 'Sample' : 'Top'} ${v.size} · `,
                    el('a', { href: `public/${v.json}`, target: '_blank', rel: 'noopener', textContent: 'view' }),
                    ' · ',
                    copyButton('copy', RAW_BASE + v.json, `Copy the raw JSON URL of the ${v.kind === 'sample' ? 'sample' : 'Top'} ${v.size} version`)
                ]));
            }
            info.append(variants);
        }

        root.append(el('div', { className: 'list-item' }, [info, links]));
    }
}

// ---------------------------------------------------------------------------
// Per-list detail view (?list=<json>)
// ---------------------------------------------------------------------------

/** Whitelists a requested json path against the directory (source list or one of its variants). */
function findEntry(json) {
    if (listsByJson.has(json)) return { entry: listsByJson.get(json), json };
    for (const l of lists) {
        if (l.smaller && l.smaller.some(v => v.json === json)) return { entry: l, json };
    }
    return null;
}

async function renderListDetail(json) {
    const section = $('view-list');
    section.replaceChildren(
        el('a', { className: 'backlink', href: './', textContent: '← Back to the directory' }),
        el('p', { className: 'loading', textContent: 'Loading list…' })
    );

    const found = findEntry(json);
    if (!found) {
        section.replaceChildren(
            el('a', { className: 'backlink', href: './', textContent: '← Back to the directory' }),
            el('h2', { textContent: 'Unknown list' }),
            el('p', { className: 'empty', textContent: `No tracked list matches "${json}".` })
        );
        return;
    }
    const entry = found.entry;
    const isVariant = found.json !== entry.json;
    document.title = `${entry.name} — Letterboxd Radarr Lists`;

    const meta = [entry.category];
    if (entry.total != null) meta.push(`${entry.total} films`);
    if (entry.lastScraped && entry.lastScraped !== '-') meta.push(`scraped ${entry.lastScraped}`);
    if (entry.lastUpdated && entry.lastUpdated !== '-') meta.push(`updated ${entry.lastUpdated}`);
    if (isVariant) meta.push('smaller version');

    const header = el('div', { className: 'list-header' }, [
        el('h2', {}, [
            el('span', { textContent: entry.name }),
            badge(entry.status)
        ]),
        el('div', { className: 'meta', textContent: meta.join(' · ') })
    ]);
    if (entry.letterboxd) {
        header.append(el('div', { className: 'meta' }, [
            'View on ',
            el('a', { href: entry.letterboxd, target: '_blank', rel: 'noopener', textContent: 'Letterboxd' })
        ]));
    }

    const endpoints = el('div', { className: 'endpoints' }, [
        el('div', { className: 'row' }, [
            el('span', { className: 'label', textContent: 'Radarr (raw)' }),
            el('span', { className: 'url', textContent: RAW_BASE + found.json }),
            copyButton('Copy', RAW_BASE + found.json, 'Copy the raw JSON URL')
        ]),
        el('div', { className: 'row' }, [
            el('span', { className: 'label', textContent: 'GitHub Pages' }),
            el('span', { className: 'url', textContent: pagesUrl(found.json) }),
            copyButton('Copy', pagesUrl(found.json), 'Copy the Pages URL')
        ]),
        el('div', { className: 'row' }, [
            el('span', { className: 'label', textContent: 'jsDelivr CDN (~12 h cache)' }),
            el('span', { className: 'url', textContent: JSDELIVR_BASE + found.json }),
            copyButton('Copy', JSDELIVR_BASE + found.json, 'Copy the jsDelivr URL')
        ])
    ]);

    if (entry.smaller && entry.smaller.length && !isVariant) {
        const variants = el('div', { className: 'variants' }, [el('span', { textContent: 'Smaller versions:' })]);
        for (const v of entry.smaller) {
            variants.append(el('span', {}, [
                `${v.kind === 'sample' ? 'Sample' : 'Top'} ${v.size} · `,
                el('a', { href: `?list=${encodeURIComponent(v.json)}`, textContent: 'details' }),
                ' · ',
                copyButton('copy URL', RAW_BASE + v.json, `Copy the raw JSON URL of the ${v.kind === 'sample' ? 'sample' : 'Top'} ${v.size} version`)
            ]));
        }
        endpoints.after(variants);
    }

    const filmsContainer = el('div');
    section.replaceChildren(
        el('a', { className: 'backlink', href: './', textContent: '← Back to the directory' }),
        header,
        endpoints,
        filmsContainer
    );

    const films = await fetchJson(`public/${found.json}`);
    if (!films) {
        filmsContainer.append(el('p', { className: 'empty', textContent: 'Could not load the list JSON. It may not have been scraped yet — try the raw URL above.' }));
        return;
    }

    // Movement badges from the rank history (source lists only; 404 -> hide the affordance)
    let history = null;
    if (!isVariant && !found.json.includes('/')) {
        history = await fetchJson(`public/rank-history/${found.json}`);
    }
    const deltaFor = (slug) => {
        if (!history || !history.films[slug]) return null;
        const ranks = history.films[slug];
        const last = ranks[ranks.length - 1];
        const prev = ranks[ranks.length - 2];
        if (last != null && prev != null && last !== prev) {
            return { className: last < prev ? 'up' : 'down', text: last < prev ? `▲ ${prev - last}` : `▼ ${prev - last}` };
        }
        if (last != null && prev == null) {
            return { className: 'new', text: '🆕 new' };
        }
        return null;
    };

    renderFilmRows(filmsContainer, films, deltaFor, 200);
}

function renderFilmRows(container, films, deltaFor, limit) {
    const ol = el('ol', { className: 'film-list' });
    const rows = (slice) => slice.map((m, i) => {
        const slug = String(m.clean_title || '').replace(/^\/+|\/+$/g, '').replace(/^film\//, '');
        const delta = deltaFor ? deltaFor(slug) : null;
        const links = [];
        if (m.id) links.push(el('a', { href: `https://www.themoviedb.org/movie/${m.id}`, target: '_blank', rel: 'noopener', textContent: 'TMDb' }));
        if (m.tmdb_tv_id) links.push(el('a', { href: `https://www.themoviedb.org/tv/${m.tmdb_tv_id}`, target: '_blank', rel: 'noopener', textContent: 'TMDb TV' }));
        if (m.imdb_id) links.push(el('a', { href: `https://www.imdb.com/title/${m.imdb_id}/`, target: '_blank', rel: 'noopener', textContent: 'IMDb' }));
        links.push(el('a', { href: `?film=${encodeURIComponent(slug)}`, textContent: 'lists' }));
        return el('li', {}, [
            el('a', { className: 'film-title', href: `https://letterboxd.com${m.clean_title}`, target: '_blank', rel: 'noopener', textContent: m.title }),
            el('span', { className: 'film-year', textContent: m.release_year || '' }),
            delta ? el('span', { className: `delta ${delta.className}`, textContent: delta.text }) : '',
            (!m.id && !m.tmdb_tv_id) ? el('span', { className: 'unresolved', title: 'No TMDb id resolved (yet)', textContent: 'unresolved' }) : '',
            el('span', { className: 'film-links' }, links)
        ]);
    });

    ol.append(...rows(films.slice(0, limit)));
    container.replaceChildren(ol);
    if (films.length > limit) {
        container.append(el('button', {
            className: 'show-all',
            type: 'button',
            textContent: `Show all ${films.length} films`,
            onclick: () => renderFilmRows(container, films, deltaFor, films.length)
        }));
    }
}

// ---------------------------------------------------------------------------
// Film search view (?film=<slug> or ?film= for the search box)
// ---------------------------------------------------------------------------

let filmIndexPromise = null;

/** Lazily loads all film-index shards and builds a title search index (about 5 MB, once). */
function ensureFilmIndex() {
    if (!filmIndexPromise) {
        filmIndexPromise = (async () => {
            const manifest = await fetchJson('public/film-index/_index.json');
            const shardNames = manifest && manifest.shards
                ? Object.values(manifest.shards).map(s => s.file)
                : [];
            const shards = await Promise.all(shardNames.map(f => fetchJson(`public/film-index/${f}`)));
            const search = [];
            const bySlug = new Map();
            for (const shard of shards) {
                if (!shard) continue;
                for (const [slug, film] of Object.entries(shard.films || {})) {
                    bySlug.set(slug, film);
                    search.push({ slug, title: film.title, year: film.release_year, lower: (film.title || '').toLowerCase() });
                }
            }
            return { search, bySlug, films: bySlug.size };
        })();
    }
    return filmIndexPromise;
}

function filmSearchBox(resultsContainer) {
    const input = el('input', { type: 'search', placeholder: 'Type a film title…', 'aria-label': 'Search films' });
    const status = el('p', { className: 'meta', role: 'status' });
    let timer = null;
    input.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(async () => {
            const q = input.value.trim().toLowerCase();
            if (q.length < 2) { resultsContainer.replaceChildren(); status.textContent = ''; return; }
            status.textContent = 'Searching the film index (first search downloads about 5 MB)…';
            const { search } = await ensureFilmIndex();
            const starts = [];
            const contains = [];
            for (const f of search) {
                if (f.lower.startsWith(q)) starts.push(f);
                else if (f.lower.includes(q)) contains.push(f);
            }
            const matches = [...starts, ...contains].slice(0, 50);
            status.textContent = `${starts.length + contains.length} match(es)${starts.length + contains.length > 50 ? ' — showing 50' : ''}`;
            resultsContainer.replaceChildren(...matches.map(f => el('div', { className: 'film-result' }, [
                el('a', { className: 'film-title', href: `?film=${encodeURIComponent(f.slug)}`, textContent: f.title }),
                ' ',
                el('span', { className: 'film-year', textContent: f.year || '' }),
                ' ',
                el('span', { className: 'meta', textContent: `→ ${f.slug}` })
            ])));
        }, 150);
    });
    return el('div', { className: 'film-search-controls' }, [input, status]);
}

async function renderFilm(slugParam) {
    const section = $('view-film');
    const results = el('div');
    const box = filmSearchBox(results);

    if (!slugParam) {
        document.title = 'Find a film — Letterboxd Radarr Lists';
        section.replaceChildren(
            el('h2', { textContent: 'Find a film' }),
            el('p', { className: 'meta', textContent: 'Which tracked lists contain a film? Search by title.' }),
            box, results
        );
        section.querySelector('input').focus();
        return;
    }

    const slug = slugParam.replace(/^\/+|\/+$/g, '').replace(/^film\//, '');
    section.replaceChildren(el('p', { className: 'loading', textContent: 'Looking up the film index…' }));

    const c = slug.charAt(0).toLowerCase();
    const shard = (c >= 'a' && c <= 'z') ? c : '_other';
    const data = await fetchJson(`public/film-index/${shard}.json`);
    const film = data && data.films ? data.films[slug] : null;

    if (!film) {
        document.title = 'Find a film — Letterboxd Radarr Lists';
        section.replaceChildren(
            el('h2', { textContent: 'Film not found' }),
            el('p', { className: 'empty', textContent: `"${slug}" is not in the film index (it may have left every tracked list). Try a search:` }),
            box, results
        );
        return;
    }

    document.title = `${film.title} — Letterboxd Radarr Lists`;
    const links = [];
    if (film.id) links.push(el('a', { href: `https://www.themoviedb.org/movie/${film.id}`, target: '_blank', rel: 'noopener', textContent: 'TMDb' }));
    if (film.imdb_id) links.push(el('a', { href: `https://www.imdb.com/title/${film.imdb_id}/`, target: '_blank', rel: 'noopener', textContent: 'IMDb' }));
    links.push(el('a', { href: `https://letterboxd.com/film/${slug}/`, target: '_blank', rel: 'noopener', textContent: 'Letterboxd' }));

    const cards = (film.lists || []).map(({ list, position }) => {
        const entry = listsByJson.get(list);
        const name = entry ? entry.name : list.replace(/\.json$/, '');
        return el('div', { className: 'list-item' }, [
            el('div', {}, [
                el('a', { className: 'name', href: `?list=${encodeURIComponent(list)}`, textContent: name }),
                entry ? badge(entry.status) : '',
                el('div', { className: 'meta', textContent: `position ${position} in the list` })
            ]),
            el('div', { className: 'links' }, [
                entry && entry.letterboxd ? el('a', { href: entry.letterboxd, target: '_blank', rel: 'noopener', textContent: 'Letterboxd' }) : '',
                el('a', { href: `public/${list}`, target: '_blank', rel: 'noopener', textContent: 'View JSON' })
            ])
        ]);
    });

    section.replaceChildren(
        el('h2', {}, [
            el('span', { textContent: film.title }),
            ' ',
            el('span', { className: 'film-year', textContent: film.release_year || '' })
        ]),
        el('p', { className: 'links', style: 'gap: 0.75rem;' }, links),
        el('h3', { textContent: `Appears in ${film.lists.length} tracked list(s)` }),
        el('div', { className: 'appears-in' }, cards)
    );
}

// ---------------------------------------------------------------------------
// Movers view (?movers)
// ---------------------------------------------------------------------------

async function renderMovers() {
    const section = $('view-movers');
    document.title = 'Movers — Letterboxd Radarr Lists';
    section.replaceChildren(el('p', { className: 'loading', textContent: 'Loading the newest movers digest…' }));

    // The movers files are named by archive month (the month before they were generated):
    // walk back until one resolves.
    let digest = null;
    for (let i = 1; i <= 13 && !digest; i++) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        digest = await fetchJson(`public/rank-history/movers/${month}.json`);
    }
    if (!digest) {
        section.replaceChildren(
            el('h2', { textContent: 'Movers' }),
            el('p', { className: 'empty', textContent: 'No movers digest is available yet. It is generated by the monthly archive workflow.' })
        );
        return;
    }

    const pretty = (json) => {
        const entry = listsByJson.get(json);
        return entry ? entry.name : json.replace(/\.json$/, '').replace(/-/g, ' ');
    };
    const row = (m, extras = []) => {
        const slug = m.slug;
        return el('div', { className: 'mover-row' }, [
            el('a', { className: 'film-title', href: `?film=${encodeURIComponent(slug)}`, textContent: m.title }),
            ...extras
        ]);
    };

    const groups = [];
    for (const m of digest.lists) {
        const parts = [];
        const addSection = (title, rows, kind) => {
            if (!rows.length) return;
            const list = el('div', { className: 'mover-group' });
            list.append(el('h3', {}, [`${title} `, el('span', { className: 'meta', textContent: `(${rows.length})` })]));
            for (const r of rows.slice(0, kind === 'top' ? 10 : 25)) {
                if (kind === 'climb') {
                    list.append(row(r, [el('span', { className: 'from-to', textContent: `${r.from} → ${r.to}` }), el('span', { className: 'delta up', textContent: `▲ ${r.delta}` })]));
                } else if (kind === 'drop') {
                    list.append(row(r, [el('span', { className: 'from-to', textContent: `${r.from} → ${r.to}` }), el('span', { className: 'delta down', textContent: `▼ ${r.delta}` })]));
                } else if (kind === 'enter') {
                    list.append(row(r, [el('span', { className: 'from-to', textContent: `entered at #${r.position}` }), el('span', { className: 'delta new', textContent: '🆕' })]));
                } else {
                    list.append(row(r, [el('span', { className: 'from-to', textContent: `left from #${r.previous_position}` }), el('span', { className: 'delta down', textContent: '📉' })]));
                }
            }
            if (rows.length > (kind === 'top' ? 10 : 25)) {
                list.append(el('p', { className: 'meta', textContent: `… and ${rows.length - (kind === 'top' ? 10 : 25)} more` }));
            }
            parts.push(list);
        };
        addSection('Biggest climbers', m.climbers || [], 'climb');
        addSection('Biggest drops', m.droppers || [], 'drop');
        addSection('Entered the list', m.entries || [], 'enter');
        addSection('Left the list', m.exits || [], 'exit');

        if (parts.length) {
            groups.push(el('div', { className: 'movers-list' }, [
                el('h3', {}, [
                    el('a', { href: `?list=${encodeURIComponent(m.list)}`, textContent: pretty(m.list) }),
                    ' ',
                    el('span', { className: 'meta', textContent: `${m.month} vs ${m.previous_month}` })
                ]),
                ...parts
            ]));
        }
    }

    section.replaceChildren(
        el('h2', { textContent: `Movers — ${digest.month}` }),
        el('p', { className: 'meta', textContent: `Rank changes between ${digest.previous_month_label || digest.month} and the previous month, from the monthly archives.` }),
        groups.length ? el('div', {}, groups) : el('p', { className: 'empty', textContent: 'Nothing moved this month.' })
    );
    // The digest carries per-list previous months; fix the subtitle from the first list
    if (digest.lists.length) {
        section.querySelector('.meta').textContent =
            `Rank changes vs the previous month, from the monthly archives (generated ${digest.generated_at}).`;
    }
}

// ---------------------------------------------------------------------------
// Theme + boot
// ---------------------------------------------------------------------------

function initThemeToggle() {
    const toggle = $('theme-toggle');
    const sync = () => { toggle.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀️' : '🌓'; };
    toggle.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('lbr-theme', next); } catch (e) { /* unavailable */ }
        sync();
    });
    sync();
}

function boot() {
    initThemeToggle();
    for (const id of ['search', 'category', 'status']) $(id).addEventListener('input', renderDirectory);

    fetchJson('lists_directory.json')
        .then(data => {
            if (!Array.isArray(data)) throw new Error('directory is not a list');
            lists = data;
            listsByJson = new Map(lists.map(l => [l.json, l]));
            for (const c of [...new Set(lists.map(l => l.category))]) {
                $('category').append(el('option', { value: c, textContent: c }));
            }
            window.addEventListener('popstate', render);
            render();
        })
        .catch(() => {
            $('lists').replaceChildren(el('p', { className: 'empty', textContent: 'Could not load the list index. Try the Full Lists Directory below.' }));
        });
}

boot();
