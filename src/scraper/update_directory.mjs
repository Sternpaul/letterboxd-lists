import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseDailyJsonFiles, parseSeasonalJsonFiles, getSubsetSources, planSubsets, buildLegacyOutputs, isRanked } from './make_subsets.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scraperDir = __dirname;
const rootDir = path.resolve(__dirname, '../../');

const officialListsPath = path.join(scraperDir, 'official_lists.json');
const lastScrapedPath = path.join(scraperDir, 'last_scraped.json');
const ymlFile = path.join(rootDir, '.github/workflows/update_lists.yml');
const publicDir = path.join(rootDir, 'public');
const readmePath = path.join(rootDir, 'lists_directory.md');
const jsonIndexPath = path.join(rootDir, 'lists_directory.json');
const listsJsonPath = path.join(rootDir, 'lists.json');

let officialLists = [];
if (fs.existsSync(officialListsPath)) {
    officialLists = JSON.parse(fs.readFileSync(officialListsPath, 'utf8'));
}

// official_lists.json is not ordered by category, so group the entries (stable, in order of first appearance)
// instead of repeating category headers every time the category changes.
// Date-based categories are sorted: "By Decade" oldest to newest (1910s ... 2020s); "Year in Review", "Top Films Report"
// and "Most Anticipated Leaderboard" newest first (year, then month; "Top" before "Midway"). Others keep their file order.
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function sortKey(list) {
    const name = list.name.toLowerCase();
    if (list.category === 'By Decade') {
        return [parseInt((name.match(/\b(1[89]\d0|20\d0)s\b/) || [])[1], 10) || 0, 0, 0];
    }
    if (['Year in Review', 'Top Films Report', 'Most Anticipated Leaderboard'].includes(list.category)) {
        const year = parseInt((name.match(/\b(19\d\d|20\d\d)\b/) || [])[1], 10) || 0;
        const decade = /\b(19|20)\d0s\b/.test(name) ? 1 : 0; // "2020s Midway" / "2010s Top 250" go after the single years
        const month = MONTHS.findIndex(m => name.includes(m)) + 1; // 0 = no month ("2026 Underseen")
        const midway = name.includes('midway') ? 1 : 0;
        return [-year, decade, (month === 0 ? -13 : -month) + midway];
    }
    return [0, 0, 0];
}
const compareKeys = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
const categoryOrder = [...new Set(officialLists.map(l => l.category))];
officialLists = officialLists
    .map((list, index) => ({ list, index }))
    .sort((a, b) => categoryOrder.indexOf(a.list.category) - categoryOrder.indexOf(b.list.category)
        || compareKeys(sortKey(a.list), sortKey(b.list))
        || a.index - b.index)
    .map(x => x.list);

let lastScrapedMap = {};
if (fs.existsSync(lastScrapedPath)) {
    try {
        lastScrapedMap = JSON.parse(fs.readFileSync(lastScrapedPath, 'utf8'));
    } catch (e) {
        console.warn('Could not parse last_scraped.json:', e.message);
    }
}

let ymlContent = '';
if (fs.existsSync(ymlFile)) {
    ymlContent = fs.readFileSync(ymlFile, 'utf8');
}

const dailyJsonFiles = parseDailyJsonFiles(ymlContent);
const seasonalJsonFiles = parseSeasonalJsonFiles(ymlContent);
const currentMonth = String(new Date().getUTCMonth() + 1).padStart(2, '0');

// Smaller versions (halves/quarters) derived from every list by make_subsets.mjs
const subsetPlan = planSubsets({ publicDir, sourceFiles: getSubsetSources(ymlContent, officialLists), legacyOutputs: buildLegacyOutputs(officialLists) });
const derivedJsonFiles = new Set(subsetPlan.map(p => p.output));

// Smaller versions grouped under the list they are cut from: source file -> [{ size, json }] (largest first)
const variantsBySource = new Map();
for (const p of subsetPlan) {
    if (!fs.existsSync(path.join(publicDir, p.output))) continue;
    if (!variantsBySource.has(p.source)) variantsBySource.set(p.source, []);
    variantsBySource.get(p.source).push({ size: p.size, json: p.output, kind: p.kind });
}
for (const list of variantsBySource.values()) list.sort((a, b) => b.size - a.size);
const RAW_BASE = 'https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/master/public/';
const variantsMarkdown = (jsonName) => {
    const variants = variantsBySource.get(jsonName) || [];
    const links = variants.map(v => `[${v.size}](${RAW_BASE}${v.json})`).join(' · ');
    // unranked lists get stable random samples instead of "top N" cuts
    return variants.length > 0 && variants[0].kind === 'sample' ? `Sample: ${links}` : links;
};

// Lists scraped daily outside GitHub Actions (e.g. on a local machine, because Cloudflare blocks CI for them)
const localDailyFile = path.join(scraperDir, 'local_daily_lists.txt');
if (fs.existsSync(localDailyFile)) {
    for (const line of fs.readFileSync(localDailyFile, 'utf8').split('\n')) {
        const name = line.trim();
        if (name && !name.startsWith('#')) dailyJsonFiles.add(name);
    }
}

// Generate the markdown table
let md = "# Official Letterboxd Lists Directory\n\n";
md += "This document tracks all Official Letterboxd Lists and their sync status in this repository. Use this reference to find the exact endpoints for Radarr.\n\n";
md += "*(This directory is automatically updated after every successful GitHub Action run)*\n\n";
md += "| List Name | Status | JSON Endpoint | Total Items | Last Scraped | Last Updated | Smaller Versions |\n";
md += "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n";

let currentCategory = '';
const siteEntries = []; // machine-readable copy of the directory, rendered by index.html
const listedJsonNames = new Set();

for (const list of officialLists) {
    if (list.category !== currentCategory) {
        currentCategory = list.category;
        md += `| **${currentCategory}** | | | | | | |\n`;
    }

    let jsonName = list.jsonName;
    let endpointStr = '';
    let status = 'Not Scraped ❌';
    let totalItems = '-';
    let lastScraped = '-';
    let lastUpdated = '-';
    let isSuccess = false;

    // Check if the file exists in the repo
    if (list.trueSlug === 'tag') {
        // Special case for 'All Lists' tags
        status = 'Directory Link 📁';
        endpointStr = '';
    } else if (jsonName) {
        const filePath = path.join(publicDir, jsonName);
        if (fs.existsSync(filePath)) {
            // It exists! Determine if it's daily or one-time
            try {
                const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                totalItems = data.length.toString();
                isSuccess = true;
                
                const meta = lastScrapedMap[jsonName];
                if (meta && typeof meta === 'object') {
                    lastScraped = meta.last_scraped || '-';
                    lastUpdated = meta.last_updated || meta.last_scraped || '-';
                } else if (typeof meta === 'string') {
                    lastScraped = meta;
                    lastUpdated = meta;
                } else {
                    const stats = fs.statSync(filePath);
                    const fileDate = stats.mtime.toISOString().split('T')[0];
                    lastScraped = fileDate;
                    lastUpdated = fileDate;
                }
            } catch (e) {
                totalItems = 'Error';
                status = "Failed 🚨";
            }

            if (seasonalJsonFiles.has(jsonName)) {
                status = seasonalJsonFiles.get(jsonName).includes(currentMonth) ? 'Seasonal Sync 🟢' : 'Seasonal 📦';
            } else if (dailyJsonFiles.has(jsonName) || derivedJsonFiles.has(jsonName)) {
                status = "Daily Sync 🟢";
            } else if (status !== "Failed 🚨") {
                status = `Not actively scraped 📦`;
            }
            endpointStr = `[RAW](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/master/public/${jsonName})`;
        }
    }

    // Add extra indicators for failure
    if ((status.includes("Daily Sync") || status.includes("Seasonal Sync")) && !isSuccess) {
        status = "Failed 🚨";
    }

    if (jsonName && isSuccess) {
        listedJsonNames.add(jsonName);
        siteEntries.push({
            name: list.name,
            category: list.category,
            status: status.includes('Seasonal') ? 'seasonal' : (status.includes('Daily') ? 'daily' : 'archived'),
            json: jsonName,
            letterboxd: list.shortUrl,
            total: Number(totalItems),
            lastScraped: lastScraped,
            lastUpdated: lastUpdated,
            ...(variantsBySource.has(jsonName) ? { smaller: variantsBySource.get(jsonName) } : {})
        });
    }

    md += `| [${list.name}](${list.shortUrl}) | ${status} | ${endpointStr} | ${totalItems} | ${lastScraped} | ${lastUpdated} | ${jsonName ? variantsMarkdown(jsonName) : ''} |\n`;
}

// Daily lists that are not part of official_lists.json (e.g. community lists, watchlist)
const titleCase = (f) => f.replace(/\.json$/, '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
for (const jsonName of dailyJsonFiles) {
    if (listedJsonNames.has(jsonName)) continue;
    const filePath = path.join(publicDir, jsonName);
    if (!fs.existsSync(filePath)) continue;
    let total = null;
    try { total = JSON.parse(fs.readFileSync(filePath, 'utf8')).length; } catch (e) {}
    const meta = lastScrapedMap[jsonName];
    siteEntries.push({
        name: titleCase(jsonName),
        category: 'Other Daily Lists',
        status: 'daily',
        json: jsonName,
        letterboxd: null,
        total,
        lastScraped: (meta && typeof meta === 'object' ? meta.last_scraped : meta) || '-',
        lastUpdated: (meta && typeof meta === 'object' ? (meta.last_updated || meta.last_scraped) : meta) || '-',
        ...(variantsBySource.has(jsonName) ? { smaller: variantsBySource.get(jsonName) } : {})
    });
}

fs.writeFileSync(readmePath, md);
fs.writeFileSync(jsonIndexPath, JSON.stringify(siteEntries, null, 1) + '\n');

// A small, stable index for programs: one line per list. Unlike lists_directory.md it is not reworded for people,
// so other tools can rely on these fields.
const SERIES_NAME = /\b(mini-?series|series|tv|television|shows?)\b/i;
const listsIndex = siteEntries.map(e => ({
    name: e.name,
    section: e.category,
    json: e.json,
    size: e.total,
    ranked: isRanked(e.json),
    type: SERIES_NAME.test(e.name) ? 'series' : 'films',
}));
fs.writeFileSync(listsJsonPath, '[\n' + listsIndex.map(e => ' ' + JSON.stringify(e)).join(',\n') + '\n]\n');
console.log(`Successfully generated lists_directory.md, lists_directory.json and lists.json (${siteEntries.length} lists)`);
