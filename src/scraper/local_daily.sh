#!/usr/bin/env bash
# Daily job for lists that Cloudflare blocks on GitHub Actions (film browser pages such as
# films/popular/this/week/). Run from a non-datacenter IP, e.g. via cron:
#   0 6 * * * /path/to/letterboxd-lists/src/scraper/local_daily.sh >> /path/to/local_daily.log 2>&1
# Needs git (with push access to origin) and docker (builds a small node+curl image on first run); no local Node required.
# Treats the checkout as disposable: it is reset to origin/master before every run.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_DIR"
echo "=== $(date -u +%FT%TZ) local_daily start ==="

git fetch -q origin
git reset -q --hard origin/master

IMAGE=letterboxd-lists-scraper
if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
    docker build -q -t "$IMAGE" -f "$REPO_DIR/src/scraper/Dockerfile.local" "$REPO_DIR/src/scraper"
fi

node_run() {
    docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e npm_config_cache=/tmp/.npm \
        -v "$REPO_DIR":/work -w /work/src/scraper "$IMAGE" "$@"
}

node_run sh -c '[ -d node_modules ] || npm ci --no-audit --no-fund'
node_run node fetch_list.mjs films/popular/this/week/ ../../public/popular-this-week.json 100
node_run node update_directory.mjs
node_run node make_trakt_csv.mjs

git add -f public/popular-this-week.json public/changes/popular-this-week.json public/trakt/popular-this-week.csv src/scraper/last_scraped.json src/scraper/movie_cache.json \
    lists_directory.md lists_directory.json
if git diff --cached --quiet; then
    echo "No changes."
    exit 0
fi
git commit -q -m "Update popular-this-week.json (local)"
git push -q origin HEAD:master
echo "Pushed."
