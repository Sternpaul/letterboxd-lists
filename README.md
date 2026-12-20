# Letterboxd to Radarr Lists

[![last sync](https://img.shields.io/endpoint?url=https%3A%2F%2Fsternpaul.github.io%2Fletterboxd-lists%2Fpublic%2Fbadges%2Flast-run.json&style=flat-square)](https://sternpaul.github.io/letterboxd-lists/public/status.json)
[![lists](https://img.shields.io/endpoint?url=https%3A%2F%2Fsternpaul.github.io%2Fletterboxd-lists%2Fpublic%2Fbadges%2Flists.json&style=flat-square)](lists_directory.md)
[![daily sync](https://img.shields.io/endpoint?url=https%3A%2F%2Fsternpaul.github.io%2Fletterboxd-lists%2Fpublic%2Fbadges%2Fdaily-sync.json&style=flat-square)](.github/workflows/update_lists.yml)
[![films](https://img.shields.io/endpoint?url=https%3A%2F%2Fsternpaul.github.io%2Fletterboxd-lists%2Fpublic%2Fbadges%2Ffilms.json&style=flat-square)](public/film-index/_index.json)

This repository automatically scrapes various Letterboxd lists and converts them into Radarr-compatible JSON format. 

## How It Works ⚙️

Instead of relying on external services, this repository contains a lightweight Node.js scraper located in `src/scraper/`. 

A GitHub Actions workflow (`.github/workflows/update_lists.yml`) runs **every day at Midnight UTC** (or manually on-demand). It:
1. Crawls the target Letterboxd lists.
2. Extracts metadata (Including TMDb and IMDb IDs).
3. Formats the data as expected by Radarr.
4. Checks for differences (movies added/removed).
5. Dispatches an overview summary to Discord via Webhooks.
6. Saves the results into the `public/` folder natively on this repo and publishes them to GitHub Pages.

## Available Lists 📋

The following lists are currently tracked and updated automatically. 

> [!NOTE]
> For a full directory of all official Letterboxd lists, including archived and one-time scraped lists that are available in this repository, please view the [Full Lists Directory](lists_directory.md).

- **Top 100 French Films** (`top-100-french-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-french-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-french-films.json)
  - Smaller versions: [Top 50](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-french-films-top50.json) | [Top 25](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-25/top-100-french-films-top25.json)
- **Top 100 Anime Films** (`top-100-anime-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-anime-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-anime-films.json)
  - Smaller versions: [Top 50](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-anime-films-top50.json) | [Top 25](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-25/top-100-anime-films-top25.json)
- **The BFI 100 British Films** (`the-bfi-100-british-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/the-bfi-100-british-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/the-bfi-100-british-films.json)
- **Top 100 Best Picture Nominees With The Most Fans** (`top-100-best-picture-nominees-with-the-most.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-best-picture-nominees-with-the-most.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-best-picture-nominees-with-the-most.json)
- **Top 250 Films with the Most Fans** (`top-250-films-with-the-most-fans.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-with-the-most-fans.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-with-the-most-fans.json)
- **Letterboxd's Top 500 Films** (`letterboxds-top-500-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/letterboxds-top-500-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/letterboxds-top-500-films.json)
- **Top 100 German Films** (`top-100-german-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-german-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-german-films.json)
- **Sternpaul Watchlist** (`sternpaul-watchlist.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/sternpaul-watchlist.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/sternpaul-watchlist.json)
- **Popular This Week (Home Page Trending)** (`popular-this-week.json` - top 100, scraped daily outside GitHub Actions because Cloudflare blocks film browser pages there)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/popular-this-week.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/popular-this-week.json)
- **Top 250 Films by Heart Rate** (`top-250-films-by-heart-rate.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-by-heart-rate.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-by-heart-rate.json)
- **Top 250 Documentary Films** (`top-250-documentary-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-documentary-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-documentary-films.json)
- **Top 250 Animated Films** (`top-250-animated-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-animated-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-animated-films.json)
- **Top 250 Short Films** (`top-250-short-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-short-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-short-films.json)
- **Top 250 Miniseries** (`top-250-miniseries.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-miniseries.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-miniseries.json)
- **Top 100 Documentary Miniseries** (`top-100-documentary-miniseries.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-documentary-miniseries.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-documentary-miniseries.json)
- **Top 100 Concert Films** (`top-100-concert-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-concert-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-concert-films.json)
- **Top 100 Comedy Specials** (`top-100-comedy-specials.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-comedy-specials.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-comedy-specials.json)
- **Top 100 Pro-Shot Theatre Films** (`top-100-pro-shot-theatre-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-pro-shot-theatre-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-pro-shot-theatre-films.json)
- **Top 50 Adult Films** (`top-50-adult-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-adult-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-adult-films.json)
- **Top 250 Films of the 2020s** (`top-250-films-of-the-2020s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-2020s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-2020s.json)
- **Top 250 Films of the 2010s** (`top-250-films-of-the-2010s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-2010s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-2010s.json)
- **Top 250 Films of the 2000s** (`top-250-films-of-the-2000s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-2000s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-2000s.json)
- **Top 250 Films of the 1990s** (`top-250-films-of-the-1990s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-1990s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-1990s.json)
- **Top 250 Films of the 1980s** (`top-250-films-of-the-1980s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-1980s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-1980s.json)
- **Top 250 Films of the 1970s** (`top-250-films-of-the-1970s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-1970s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-1970s.json)
- **Top 250 Films of the 1960s** (`top-250-films-of-the-1960s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-1960s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-1960s.json)
- **Top 250 Films of the 1950s** (`top-250-films-of-the-1950s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-1950s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-1950s.json)
- **Top 250 Films of the 1940s** (`top-250-films-of-the-1940s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-1940s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-1940s.json)
- **Top 250 Films of the 1930s** (`top-250-films-of-the-1930s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-films-of-the-1930s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-films-of-the-1930s.json)
- **Top 100 Films of the 1920s** (`top-100-films-of-the-1920s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-films-of-the-1920s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-films-of-the-1920s.json)
- **Top 50 Films of the 1910s** (`top-50-films-of-the-1910s.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-films-of-the-1910s.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-films-of-the-1910s.json)
- **Top 250 Action Films** (`top-250-action-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-action-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-action-films.json)
- **Top 250 Biographical Films** (`top-250-biographical-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-biographical-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-biographical-films.json)
- **Top 250 Crime Films** (`top-250-crime-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-crime-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-crime-films.json)
- **Top 100 Film Noir Films** (`top-100-film-noir-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-film-noir-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-film-noir-films.json)
- **Top 250 Horror Films** (`top-250-horror-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-horror-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-horror-films.json)
- **Top 100 Live-Action Fantasy Films** (`top-100-live-action-fantasy-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-live-action-fantasy-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-live-action-fantasy-films.json)
- **Top 250 Musical Films** (`top-250-musical-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-musical-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-musical-films.json)
- **Top 250 Mystery Films** (`top-250-mystery-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-mystery-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-mystery-films.json)
- **Top 250 Science Fiction Films** (`top-250-science-fiction-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-science-fiction-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-science-fiction-films.json)
- **Top 100 Sports Films** (`top-100-sports-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-sports-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-sports-films.json)
- **Top 250 War Films** (`top-250-war-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-war-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-war-films.json)
- **Top 100 Western Films** (`top-100-western-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-western-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-western-films.json)
- **Top 50 Heroic Bloodshed Films** (`top-50-heroic-bloodshed-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-heroic-bloodshed-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-heroic-bloodshed-films.json)
- **Top 250 Romantic Comedy Films** (`top-250-romantic-comedy-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-romantic-comedy-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-romantic-comedy-films.json)
- **Top 250 Comedy Films** (`top-250-comedy-films.json`) *(highest-rated, community mirror)*
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-comedy-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-comedy-films.json)
- **Top 250 Drama Films** (`top-250-drama-films.json`) *(highest-rated, community mirror)*
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-drama-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-drama-films.json)
- **Top 250 Thriller Films** (`top-250-thriller-films.json`) *(most popular, community mirror)*
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-thriller-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-thriller-films.json)
- **Top 100 Samurai Films** (`top-100-samurai-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-samurai-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-samurai-films.json)
- **Top 100 Spy Films** (`top-100-spy-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-spy-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-spy-films.json)
- **Top 100 Wuxia Films** (`top-100-wuxia-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-wuxia-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-wuxia-films.json)
- **Top 100 Australian Films** (`top-100-australian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-australian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-australian-films.json)
- **Top 50 Austrian Films** (`top-50-austrian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-austrian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-austrian-films.json)
- **Top 100 British Films** (`top-100-british-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-british-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-british-films.json)
- **Top 100 Canadian Films** (`top-100-canadian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-canadian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-canadian-films.json)
- **Top 100 Danish Films** (`top-100-danish-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-danish-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-danish-films.json)
- **Top 100 Dutch Films** (`top-100-dutch-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-dutch-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-dutch-films.json)
- **Top 100 Italian Films** (`top-100-italian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-italian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-italian-films.json)
- **Top 100 South Korean Films** (`top-100-south-korean-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-south-korean-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-south-korean-films.json)
- **Top 100 Spanish Films** (`top-100-spanish-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-spanish-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-spanish-films.json)
- **Top 250 Swedish Films** (`top-250-swedish-films.json`; Letterboxd upgraded the list from 100 to 250 films, `top-100-swedish-films.json` still works and holds its first 100 films)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-swedish-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-swedish-films.json)
- **Top 50 Chilean Films** (`top-50-chilean-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-chilean-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-chilean-films.json)
- **Top 100 Argentinian Films** (`top-100-argentinian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-argentinian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-argentinian-films.json)
- **Top 100 Czech Films** (`top-100-czech-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-czech-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-czech-films.json)
- **Top 250 Brazilian Films** (`top-250-brazilian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-brazilian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-brazilian-films.json)
- **Top 50 Chilean Documentary Films** (`top-50-chilean-documentary-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-chilean-documentary-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-chilean-documentary-films.json)
- **Top 100 Hungarian Films** (`top-100-hungarian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-hungarian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-hungarian-films.json)
- **Top 250 Global South Films** (`top-250-global-south-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-global-south-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-global-south-films.json)
- **Top 100 Filipino Films** (`top-100-filipino-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-filipino-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-filipino-films.json)
- **Top 50 Georgian Films** (`top-50-georgian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-georgian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-georgian-films.json)
- **Top 100 Egyptian Films** (`top-100-egyptian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-egyptian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-egyptian-films.json)
- **Top 50 Finnish Films** (`top-50-finnish-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-finnish-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-finnish-films.json)
- **Top 50 Estonian Films** (`top-50-estonian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-estonian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-estonian-films.json)
- **Top 100 Japanese Films** (`top-100-japanese-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-japanese-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-japanese-films.json)
- **Top 50 Lithuanian Films** (`top-50-lithuanian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-lithuanian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-lithuanian-films.json)
- **Top 250 Latin American Films** (`top-250-latin-american-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-latin-american-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-latin-american-films.json)
- **Top 250 Mexican Films** (`top-250-mexican-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-mexican-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-mexican-films.json)
- **Top 50 Latvian Films** (`top-50-latvian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-latvian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-latvian-films.json)
- **Top 100 Indonesian Films** (`top-100-indonesian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-indonesian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-indonesian-films.json)
- **Top 100 Iranian Films** (`top-100-iranian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-iranian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-iranian-films.json)
- **Top 100 Indian Films** (`top-100-indian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-indian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-indian-films.json)
- **Top 50 Icelandic Films** (`top-50-icelandic-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-icelandic-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-icelandic-films.json)
- **Top 50 Peruvian Films** (`top-50-peruvian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-peruvian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-peruvian-films.json)
- **Top 250 Sub-Saharan Films** (`top-100-sub-saharan-african-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-sub-saharan-african-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-sub-saharan-african-films.json)
- **Top 100 Romanian Films** (`top-100-romanian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-romanian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-romanian-films.json)
- **Top 50 Moroccan Films** (`top-50-moroccan-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-moroccan-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-moroccan-films.json)
- **Top 50 Serbian Films** (`top-50-serbian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-serbian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-serbian-films.json)
- **Top 100 Polish Films** (`top-100-polish-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-polish-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-polish-films.json)
- **Top 50 New Zealand Films** (`top-50-new-zealand-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-new-zealand-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-new-zealand-films.json)
- **Top 50 Ukrainian Films** (`top-50-ukrainian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-ukrainian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-ukrainian-films.json)
- **Top 100 Taiwanese Films** (`top-100-taiwanese-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-taiwanese-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-taiwanese-films.json)
- **Top 50 Thai Films** (`top-50-thai-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-thai-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-thai-films.json)
- **Top 50 Vietnamese Films** (`top-50-vietnamese-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-vietnamese-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-vietnamese-films.json)
- **Top 50 Uruguayan Films** (`top-50-uruguayan-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-uruguayan-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-uruguayan-films.json)
- **Top 50 Yugoslavian Films** (`top-50-yugoslavian-films.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-50-yugoslavian-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-50-yugoslavian-films.json)
- **Top 100 Films with the Most Fans by “He” Pronoun** (`top-100-films-with-the-most-fans-by-he-pronoun.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-films-with-the-most-fans-by-he-pronoun.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-films-with-the-most-fans-by-he-pronoun.json)
- **Top 100 Films with the Most Fans by “She” Pronoun** (`top-100-films-with-the-most-fans-by-she-pronoun.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-films-with-the-most-fans-by-she-pronoun.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-films-with-the-most-fans-by-she-pronoun.json)
- **Top 250 Non-English Language Films with the Most Fans** (`top-250-non-english-language-films-with-the.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-non-english-language-films-with-the.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-non-english-language-films-with-the.json)
- **Top 250 Pre-1970s Films with the Most Fans** (`top-250-pre-1970s-films-with-the-most-fans.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-250-pre-1970s-films-with-the-most-fans.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-250-pre-1970s-films-with-the-most-fans.json)
- **Top 100 Films of the 2020s with the Most Fans** (`top-100-films-of-the-2020s-with-the-most.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-films-of-the-2020s-with-the-most.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-films-of-the-2020s-with-the-most.json)
- **Top 100 Best International Feature Oscar Nominees with the Most Fans** (`top-100-best-international-feature-oscar.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-best-international-feature-oscar.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-best-international-feature-oscar.json)
- **Top 100 Palme d’Or In Competition Nominees with the Most Fans** (`top-100-palme-dor-in-competition-nominees.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-palme-dor-in-competition-nominees.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-palme-dor-in-competition-nominees.json)
- **Top 100 Films on the Most Watchlists** (`top-100-films-on-the-most-watchlists.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-films-on-the-most-watchlists.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-films-on-the-most-watchlists.json)
- **Top 100 Fastest Films to One Million Watched** (`top-100-fastest-films-to-one-million-watched.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-fastest-films-to-one-million-watched.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/top-100-fastest-films-to-one-million-watched.json)

### Famous Community & Custom Lists 🌟

- **All Time Worldwide Box Office (The Numbers Top 100)** (`the-numbers-all-time-worldwide-box-office.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/the-numbers-all-time-worldwide-box-office.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/the-numbers-all-time-worldwide-box-office.json)
- **Movies Everyone Should Watch at Least Once** (`movies-everyone-should-watch-at-least-once.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/movies-everyone-should-watch-at-least-once.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/movies-everyone-should-watch-at-least-once.json)
- **1001 Movies You Must See Before You Die** (`1001-movies-you-must-see-before-you-die.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/1001-movies-you-must-see-before-you-die.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/1001-movies-you-must-see-before-you-die.json)
- **for when you want to feel something** (`for-when-you-want-to-feel-something.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/for-when-you-want-to-feel-something.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/for-when-you-want-to-feel-something.json)
- **You’re not the same person once the film has finished** (`youre-not-the-same-person-once-the-film-has.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/youre-not-the-same-person-once-the-film-has.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/youre-not-the-same-person-once-the-film-has.json)
- **classic movies for beginners.** (`classic-movies-for-beginners.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/classic-movies-for-beginners.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/classic-movies-for-beginners.json)
- **Psychosexual dramas, nihilistic fever dreams & surrealism with a touch of humour** (`psychosexual-dramas-nihilistic-fever-dreams.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/psychosexual-dramas-nihilistic-fever-dreams.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/psychosexual-dramas-nihilistic-fever-dreams.json)
- **Comfort Movies** (`comfort-movies.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/comfort-movies.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/comfort-movies.json)
- **what is reality?** (`what-is-reality.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/what-is-reality.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/what-is-reality.json)
- **Anxiety-Inducing Cinema** (`anxiety-inducing-cinema.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/anxiety-inducing-cinema.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/anxiety-inducing-cinema.json)
- **Definitely there was love, oh but the circumstances** (`definitely-there-was-love-oh-but-the-circumstances.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/definitely-there-was-love-oh-but-the-circumstances.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/definitely-there-was-love-oh-but-the-circumstances.json)
- **The Life of the Mind** (`the-life-of-the-mind.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/the-life-of-the-mind.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/the-life-of-the-mind.json)
- **Sigma movies** (`sigma-movies.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/sigma-movies.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/sigma-movies.json)
- **Oscar-Winning Films: Best Picture (Every Winner)** (`oscar-winning-films-best-picture.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/oscar-winning-films-best-picture.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/oscar-winning-films-best-picture.json)
- **Every Oscar-Winning Movie in All Categories** (`every-oscar-winning-movie-in-all-categories.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/every-oscar-winning-movie-in-all-categories.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/every-oscar-winning-movie-in-all-categories.json)
- **Cannes Palme d'Or Winners** (`cannes-palme-dor-winners.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/cannes-palme-dor-winners.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/cannes-palme-dor-winners.json)
- **Roger Ebert's Great Movies** (`roger-eberts-great-movies-list.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/roger-eberts-great-movies-list.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/roger-eberts-great-movies-list.json)
- **The New York Times' 100 Best Movies of the 21st Century** (`nyt-100-best-movies-of-the-21st-century.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/nyt-100-best-movies-of-the-21st-century.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/nyt-100-best-movies-of-the-21st-century.json)
- **Empire's 500 Greatest Movies of All Time (2008)** (`empire-500-greatest-movies-of-all-time-2008.json`)
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/empire-500-greatest-movies-of-all-time-2008.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/empire-500-greatest-movies-of-all-time-2008.json)
- **2025 Highest Rated Horror Films** (`2025-highest-rated-horror-films.json`) *(one-time; the next yearly edition is picked up automatically by list discovery)*
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/2025-highest-rated-horror-films.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/2025-highest-rated-horror-films.json)

### Festival Award Winners & Seasonal Lists 🎬

These lists refresh automatically in their season only (a `seasonal_scrape_list` line in the workflow with its active months), so a new festival winner lands in the list by itself when it is announced:

- **TIFF People's Choice Award Winners** (`tiff-peoples-choice-award-winners.json`) — scraped Sept–Oct
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/tiff-peoples-choice-award-winners.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/tiff-peoples-choice-award-winners.json)
- **Sundance Film Festival: U.S. Dramatic Competition Winners** (`sundance-us-dramatic-competition-winners.json`) — scraped Jan–Feb
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/sundance-us-dramatic-competition-winners.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/sundance-us-dramatic-competition-winners.json)
- **Berlin International Film Festival Golden Bear Winners** (`berlin-golden-bear-winners.json`) — scraped Feb–Mar
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/berlin-golden-bear-winners.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/berlin-golden-bear-winners.json)
- **Venice Film Festival Golden Lion Winners** (`venice-golden-lion-winners.json`) — scraped Sept–Oct
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/venice-golden-lion-winners.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/venice-golden-lion-winners.json)
- **101 Best Christmas Movies, Ranked** (`christmas-films-ranked.json`) — scraped Nov–Dec
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/christmas-films-ranked.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/christmas-films-ranked.json)

Out of season the JSON files simply keep their last state, and the [Full Lists Directory](lists_directory.md) shows them as **Seasonal 📦** (and as **Seasonal Sync 🟢** during their active months).


## The Website 🌐

The GitHub Pages site at [sternpaul.github.io/letterboxd-lists](https://sternpaul.github.io/letterboxd-lists/) is a static, no-build-step vanilla JS app with four views (deep-linkable by query string, so nothing 404s):

- **Directory** (`/`) — every tracked list with search, category/status filters and one-click copy of the raw JSON URL for Radarr.
- **List detail** (`?list=<list>.json`) — the films of a list with Letterboxd/TMDb/IMDb links, unresolved-id markers, movement badges (▲/▼/new from the rank history), and copy buttons for the raw, Pages and jsDelivr endpoints of the list and its smaller versions.
- **Find a film** (`?film=`) — search all ~15k tracked films by title and see which lists contain a film, at which position. The first search lazy-loads the film index shards (about 5 MB).
- **Movers** (`?movers`) — the newest monthly movers digest: biggest climbers/droppers, entries and exits per list.

It also has a dark mode (follows your system preference, toggle persists) and a `noscript` fallback that links the raw endpoints. The site source lives in `src/site/` (`index.html` + `assets/style.css` + `assets/app.js`); the workflow copies it to the repository root on every run, so **edit `src/site/`, never the root copy**. Serve the repository root locally (`python -m http.server`) to develop — the page fetches its data over HTTP and will not work from `file://`.

## Smaller Versions of Every List ✂️

Every list with at least 50 films (daily and manually scraped ones alike) also comes in smaller versions (a **half**, from 100 films up also a **quarter**, and from 250 films up also an **eighth**), so you can pick how many films to import into Radarr:

| Full list | Smaller versions |
| :--- | :--- |
| Top 1,000 | 500, 250 and 125 |
| Top 500 | 250, 125 and 60 |
| Top 250 | 125, 60 and 30 |
| Top 100 | 50 and 25 |
| Top 50 | 25 |

There are two kinds, depending on whether the order of the list means "best first":

- **Top N** (ranked lists, the vast majority): the **first N films of the full list**, in the same order, so a "Top 125" is the best 125. Files: `public/top-<size>/<list-name>-top<size>.json`, for example `public/top-125/top-250-war-films-top125.json`.
- **Sample N** (lists that are *not* ranked: chronological or award lists such as the Oscar winners, Palme d'Or and 1001 Movies; Criterion and Roger Ebert, which follow spine/alphabetical order; and lists curated by a person such as Comfort Movies): a **stable random sample** of N films, kept in list order. "Stable" means the same films are picked every day until the list itself changes, and a sample of 25 is always part of the sample of 50. Files: `public/sample-<size>/<list-name>-sample<size>.json`. These lists are named in `UNRANKED_SOURCES` in `src/scraper/make_subsets.mjs`.

Details:

- Both kinds are cut from the already-scraped file by `src/scraper/make_subsets.mjs`, so they cost no extra Letterboxd requests. Daily lists refresh theirs every day; manually scraped lists refresh theirs whenever you run the manual scrape (and in the daily run).
- Lists without a "Top N" in their name are cut from the nearest clean size below their film count (for example 2,215 films -> 2,000 -> 1,000 and 500). Lists with fewer than 50 films get no smaller versions.
- The older `top-100-french-films-top50.json` and `top-100-anime-films-top50.json` URLs are unchanged; they are now produced the same way.
- Each list's smaller versions are linked in the **Smaller Versions** column of the [Full Lists Directory](lists_directory.md) (samples are labelled "Sample") and on that list's card on the site's search page.

## Derived Data Products 🧮

Besides the scraped lists, the daily workflow computes a few products from data already in this repository (no extra requests to Letterboxd):

- **New Entries This Week** (`new-entries-this-week.json`) — every film that entered one of the actively scraped lists within the last 7 days and is still in it: a live "what is entering the lists right now" list, ready for Radarr.
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/new-entries-this-week.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/new-entries-this-week.json)
- **Consensus Canon Top 250** (`consensus-canon-top-250.json`) — a Borda-style aggregate of the canon lists this repository already tracks (Sight & Sound 2022, TSPDT 1,000, AFI, IMDb Top 250, Empire 500, NYT 100, r/movies Top 250, Criterion, Roger Ebert's Great Movies, Edgar Wright's 1,000, 1001 Movies). Ranked lists contribute `(N − position) / (N − 1)` points per film, unranked ones a flat point per membership; a film must appear in at least two of them.
  - [Raw JSON](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/consensus-canon-top-250.json) | [Pages JSON](https://Sternpaul.github.io/letterboxd-lists/public/consensus-canon-top-250.json)
- **Per-List Change History** (`changes/<list>.json`) — every add/remove that the Discord notification reports is also stored as a rolling per-list history (newest first, capped at 300 events or 180 days), e.g. [`changes/top-250-horror-films.json`](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/changes/top-250-horror-films.json). The history starts when a list first changes after this feature landed.
- **Film Index** (`film-index/`) — an inverted index from film slug to the lists containing it (with the current position), sharded by the slug's first letter so a lookup downloads one small file (e.g. [`film-index/t.json`](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/film-index/t.json) for *The Godfather*). Powers film search on the site; not a Radarr list. [`_index.json`](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/film-index/_index.json) is its manifest.
- **Rank History** (`rank-history/<list>.json`) — a film's position in each monthly archive snapshot, e.g. [`rank-history/letterboxds-top-500-films.json`](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/rank-history/letterboxds-top-500-films.json): `{ list, ranked, months, films: { "<slug>": [ 14, 14, null, 16 ] } }` aligned to the global archive timeline. Film metadata is deliberately not stored (it lives in the list JSONs and the film index) because these files rewrite every month. Refreshed by the monthly archive workflow; only lists with at least two snapshots get one.
- **Monthly Movers Digest** (`rank-history/movers/<YYYY-MM>.json`) — per list, the biggest climbers/droppers (rank change of at least 5), entries and exits of the newest archive month vs. the previous one, e.g. [`movers/2026-11.json`](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/rank-history/movers/2026-11.json). The last 12 months are kept, and a movers summary is posted to Discord when `DISCORD_WEBHOOK_URL` is set.

## Using with Radarr 🎬

To use these lists in Radarr:
1. Go to **Settings > Lists**.
2. Add a new **Custom List** (set to "Radarr" / "Custom" depending on version).
3. Under **List URL**, point it to the required list using one of the following formats:

**Option A: Raw GitHub File (Recommended)**
```text
https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/top-100-best-picture-nominees-with-the-most.json
```

**Option B: GitHub Pages Deployment**
```text
https://Sternpaul.github.io/letterboxd-lists/public/top-100-best-picture-nominees-with-the-most.json
```

**Option C: jsDelivr CDN**
```text
https://cdn.jsdelivr.net/gh/Sternpaul/letterboxd-lists@master/public/top-100-best-picture-nominees-with-the-most.json
```
jsDelivr serves these files from a global CDN, which is a good choice if GitHub throttles you or you need CORS. Note that jsDelivr caches branch files for up to 12 hours, so lists served from it can trail the raw file (Option A, ~5 minutes behind) by up to half a day.

**(Just swap out the filename at the end of the URL for the specific list you want to use from the 'Available Lists' section above)*.

## Using with Trakt 📺

Every list is also exported as a Trakt-importable CSV under [`public/trakt/`](public/trakt/) (e.g. [`public/trakt/top-250-horror-films.csv`](https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/trakt/top-250-horror-films.csv)), refreshed with every daily and manual scrape:

1. Download the CSV of a list (any URL format from the Radarr section works, with `.csv` instead of `.json`).
2. On trakt.tv, go to **Settings → Import → "CSV File"** and upload it.
3. Every row carries an explicit `watchlist` action, so the import adds the films to your **watchlist** — nothing is ever marked watched.

Notes: the two miniseries lists are exported as `show` rows with IMDb ids (their stored TMDb ids are movie ids, which would be wrong for shows); rows whose ids Trakt does not recognize fall back to title+year matching; the current importer cannot create named personal lists from a CSV — import to the watchlist and use Trakt's list tooling from there.

## Using with Sonarr 📺

The two miniseries lists are also published in Sonarr's **Custom Lists** format under [`public/sonarr/`](public/sonarr/), refreshed daily:

1. In Sonarr, go to **Settings → Import Lists** and add a **Custom List**.
2. Point the list URL at one of:
   ```text
   https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/sonarr/top-250-miniseries.json
   https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/refs/heads/master/public/sonarr/top-100-documentary-miniseries.json
   ```
   (the GitHub Pages and jsDelivr URL formats work too, with `public/sonarr/` in the path.)
3. Sonarr v4 resolves entries by `tvdbId`; Sonarr v5 additionally accepts `tmdbId`/`imdbId`, which are always included.

Every entry is emitted in list order. TVDB ids are resolved through the TMDb API (`TMDB_API_KEY` repository secret) and cached, so a temporarily unresolvable entry self-heals on a later run; entries that stay unresolved keep `tvdbId: 0` — Sonarr v4 silently skips those, v5 can still match them by TMDb/IMDb id.

## Discord Notifications 🔔

This repository includes native, rich Discord Webhook notifications. It will push a beautiful summary panel to your server every night.

- If **movies were added or removed**, you will get a green/red breakdown showing the exact differences and exact movie titles that were changed.
- If **nothing changed**, you will get a green success embed printing out the total synced movie counts to prove the execution ran smoothly.
- If the **Action fails completely** (e.g. Letterboxd servers are down), you will get a red error alert with a direct URL linking to the GitHub Action logs.
- If **actively scraped lists go stale** (no successful scrape within 2 days — 4 days for the locally scraped `popular-this-week`, because that job only runs when the local machine is on), you will get a yellow warning embed listing them. This catches multi-day outages and a silently stopped local job. Thresholds: `STALE_DAYS` / `STALE_DAYS_LOCAL` env vars; `DRY_RUN=1` prints the payload instead of posting (for testing without a webhook).

**To enable this:**
1. Navigate to **Settings > Secrets and variables > Actions** in your GitHub repository.
2. Click **New repository secret**.
3. Name the secret exactly `DISCORD_WEBHOOK_URL`.
4. Paste your Discord channel Webhook URL into the secret body.

## Status Heartbeat & Badges 📡

Every scraping run writes [`public/status.json`](https://sternpaul.github.io/letterboxd-lists/public/status.json) — a machine-readable heartbeat with:

- `lastRun`: date, `success`/`partial` status, workflow link, failed lists, scraped count and today's add/remove totals (from the change logs),
- `counts`: registry entries, hosted lists, actively scraped lists, unique films, total entries, unresolved TMDb ids,
- `lists`: one metadata row per list (status `daily`/`seasonal`/`archived`, category, total, last scraped/updated, unresolved id count, error) — metadata only, no film-level personal data.

The four badges at the top of this README are [shields.io endpoint badges](https://shields.io/endpoint) fed by static JSON files from [`public/badges/`](public/badges/), regenerated with every run. The `last sync` badge turns yellow when the freshest actively scraped list is 3–7 days old and red beyond that.

## List Tracking & Scrape Manifest 📊

All list metadata, scrape history, and content modification timestamps are tracked using a dedicated manifest:

- **Manifest File**: `src/scraper/last_scraped.json` tracks two separate ISO dates (`YYYY-MM-DD`) for each list:
  - **`last_scraped`**: The date when the scraper last checked / fetched the list from Letterboxd.
  - **`last_updated`**: The date when the actual *movie content* of the list changed (movies added, removed, or reordered).
- **Automatic Updates**: When `fetch_list.mjs` runs:
  - It always updates `last_scraped` to today's date.
  - If changes to the movie list were detected (`added` or `removed`), it also updates `last_updated` to today's date.
- **Directory Generator**: `update_directory.mjs` reads `last_scraped.json` to generate [lists_directory.md](lists_directory.md), providing full visibility into both sync frequency and content freshness for **Daily Sync 🟢** and **Not actively scraped 📦** lists. It also writes [lists.json](lists.json), a small index for programs with one entry per list: `name`, `section`, `json` (the file under `public/`), `size`, `ranked` (`false` for chronological, alphabetical or curated lists) and `type` (`films` or `series`). Read list names and sections from there rather than from the Markdown directory, whose wording may change.

## Local Development & Scraper Commands 💻

You can run the scraper locally using Node.js:

### 1. Install Dependencies
```bash
cd src/scraper
npm install
```

### 2. Scrape a Specific Letterboxd List
```bash
# Usage: node fetch_list.mjs <listSlug> <outputFilePath> [limit]
node fetch_list.mjs official/list/top-250-films-of-the-2020s/ ../../public/top-250-films-of-the-2020s.json
```
- To limit the scrape (e.g. only top 50):
```bash
node fetch_list.mjs official/list/top-100-french-films/ ../../public/top-100-french-films-top50.json 50
```
- To scrape a community/custom list:
```bash
node fetch_list.mjs ellefnning/list/for-when-you-want-to-feel-something/ ../../public/for-when-you-want-to-feel-something.json
```

### 3. Scrape Worldwide Box Office Chart (The Numbers)
```bash
node fetch_the_numbers.mjs
```
This scrapes the Top 100 All-Time Worldwide Grossing Films from [The Numbers](https://www.the-numbers.com/box-office-records/worldwide/all-movies/cumulative/all-time) and resolves TMDb and IMDb IDs into `public/the-numbers-all-time-worldwide-box-office.json`.

### 4. Update the Lists Directory Table
```bash
node update_directory.mjs
```
This regenerates `lists_directory.md` with updated counts, sync statuses, and last scrape dates.

### 5. Adding a New List to Daily Automation
To schedule a list for automatic daily updates:
1. Open `.github/workflows/update_lists.yml`.
2. Add a new `scrape_list ...` line (same arguments as `node fetch_list.mjs`; it retries failed scrapes) under the **Fetch and filter lists** step.
3. Run `node update_directory.mjs` to promote the list from `Not actively scraped 📦` to `Daily Sync 🟢`.

Anyone (including you) can also just open a **📋 List Request** issue: a bot validates the Letterboxd URL, scrapes the list once and opens a pull request — merging it is the approval. See [Requesting a New List](#requesting-a-new-list-).

### 6. Scrape Non-Daily Lists Locally
You can run the batch dispatcher to scrape and update lists that are not in the daily schedule:
```bash
# Scrape all non-daily lists
node scrape_non_daily.mjs

# Scrape a specific category
node scrape_non_daily.mjs --category "Famous Community Lists"

# Filter by keyword or slug substring
node scrape_non_daily.mjs --filter "reality"

# Preview which lists will be scraped without making network requests
node scrape_non_daily.mjs --dry-run --category "By Decade"
```

## Manual On-Demand Scraping Workflow (Owner Only) 🚀

This repository includes a dedicated manual GitHub Actions workflow (`.github/workflows/manual_scrape.yml`) that allows the repository owner to trigger a full or filtered update of all lists that are **not** scraped daily.

### Security & Access Control 🔒
- **Owner-Gated**: Execution is strictly restricted to the repository owner (`${{ github.repository_owner }}`).
- If any other user or fork attempts to run the action, the workflow immediately halts and exits with an unauthorized error.

### How to Trigger the Manual Update:
1. Go to the **Actions** tab in this GitHub repository.
2. Under **Workflows** in the left sidebar, click on **Manual Scrape Non-Daily Lists**.
3. Click the **Run workflow** dropdown on the right.
4. (Optional) Customize the execution parameters:
   - **Category**: Select a specific category (e.g. `Famous Community Lists`, `Core Lists`, `By Genre & Style`, `By Country & Region`, etc.) or leave as `All`.
   - **Optional Filter**: Type a list name, keyword, or JSON filename to only scrape matching lists (or leave blank to scrape everything in the selected category).
5. Click **Run workflow**.

Upon completion:
- All target JSON files in `public/` are refreshed.
- `src/scraper/last_scraped.json` timestamps are updated.
- `lists_directory.md` is automatically regenerated.
- GitHub Pages is redeployed.
- A summary embed is dispatched to your configured Discord Webhook.

## Requesting a New List 📬

Anyone can request that a Letterboxd list be tracked — no code required:

1. Open an issue and pick the **📋 List Request** form.
2. Paste the Letterboxd list URL (boxd.it short links work too) and choose an update frequency.
3. The [list request bot](.github/workflows/list_request.yml) validates the URL (public list pages only), scrapes the list once, and opens a pull request with the registry entry, the workflow line, the scraped JSON and regenerated derived outputs.
4. **A maintainer approves the request by merging the pull request** — the list is then picked up by the next daily run (or by manual scrapes, for the "not actively scraped" choice).

The bot guards itself: film-browser URLs (`films/...`) are rejected (Cloudflare blocks CI for them), private or empty lists fail validation, duplicates are refused, lists over 5,000 films are too big for an automated PR, and runs are serialized globally so a burst of requests cannot hammer Letterboxd. Progress and the result are commented on the issue; the request is labelled `list-request-invalid` or `list-request-validated` accordingly.

## Scraper Network Architecture & Caching Engine 🛡️

To ensure maximum reliability and speed when running both in GitHub Actions and locally, the scraping pipeline incorporates a resilient network architecture and two-tier caching mechanism:

### 1. Dual-Stack IPv4 Enforcement
Node.js 18+ and 20+ enable Happy Eyeballs dual-stack address selection (`autoSelectFamily: true`) by default. In hosted cloud runner environments like GitHub Actions (Ubuntu), IPv6 routing or Cloudflare IPv6 ingress can intermittently hang or drop TCP SYN packets, resulting in `AggregateError [ETIMEDOUT]`.
- All requests in `utils.mjs` utilize customized `https.Agent` and `http.Agent` instances with `family: 4` and `keepAlive: true`.
- This ensures fast, direct IPv4 socket connections to Letterboxd and Cloudflare, bypassing IPv6 black holes.

### 2. Request Timeouts & Exponential Backoff Retries
- All HTTP requests enforce an explicit **20-second timeout** (`timeout: 20000`) rather than the default infinite wait (`0`).
- The `fetchWithRetry()` helper automatically retries transient errors (`ETIMEDOUT`, `ECONNRESET`, `ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`, HTTP 429, and HTTP 5xx) up to 4 times.
- Retries apply exponential backoff with random jitter to prevent thundering herds, and dynamically honor `Retry-After` headers during rate limiting.

### 3. Two-Tier Metadata Caching with Smart Refresh & Zero-Drop Guarantee (`movie_cache.json`)
Letterboxd list pages only contain film titles and URL slugs—TMDb and IMDb IDs reside on individual movie detail pages. Previously, scraping 65 lists daily generated **over 10,000 requests**, easily triggering Cloudflare's bot mitigation.
- **List-Level Cache**: When `fetch_list.mjs` scrapes a list, it first inspects the existing target JSON file in `public/`. If a movie's metadata (TMDb/IMDb ID and year) already exists and is fresh, it is reused instantly without contacting Letterboxd.
- **Global Shared Cache (`src/scraper/movie_cache.json`)**: A centralized cache file tracks over 14,200 unique films across all Letterboxd lists. If a movie appears across multiple lists (e.g. *The Godfather* or *Parasite*), it is resolved from cache in under 1 millisecond.
- **Smart Stale Detection & Title Updates**:
  - **New Movies**: Slugs not yet in the cache are always fetched from Letterboxd.
  - **Missing TMDb IDs**: If a film previously had `id: 0` (no TMDb ID assigned yet), it is automatically re-checked to pick up newly added TMDb IDs.
  - **Tentative Titles**: Movies with tentative titles containing `"Untitled"`, `"Project"`, or `"TBA"` are automatically re-checked to pick up official title changes (e.g. when an untitled sequel receives its official name).
  - **Upcoming & Current Year Films**: All films released in the current year or in the future carry a 3-day TTL and are periodically re-verified against Letterboxd for title or release date revisions.
  - **Catalog Films**: Classic released films with confirmed TMDb IDs are permanently cached to avoid redundant network traffic.
- **Multi-Layout HTML Parser**: The scraper supports all Letterboxd list formats seamlessly—including standard lists (`ul.poster-list`, `li.posteritem`), user watchlists (`.poster-grid`, `ul.grid`, `li.griditem`), and custom grids, while strictly excluding sidebar preview widgets and similar list recommendations.
- **Zero-Drop Guarantee**: The final JSON list is assembled directly from the live Letterboxd list slugs. Even in the rare event of a network error or 404 on an individual film, the scraper generates a clean fallback record (`id: 0`) rather than dropping the movie. The output JSON length is strictly guaranteed to match the Letterboxd list length.
- **Testing**: Run `npm test` inside `src/scraper/` to execute the automated cache safety, zero-omission, and watchlist HTML parsing test suite (`test_cache_safety.mjs`).
- **Result**: Daily request volume dropped from **~10,000+** down to **~70 requests**, reducing daily GitHub Actions runtime from ~25 minutes to ~1.5 minutes while remaining 100% resilient to renames, ID additions, layout differences, and new entries.

## Monthly Lists Archive 🏛️

To preserve historical rankings and track how Letterboxd lists evolve over time, the repository maintains a dedicated monthly archive system under the [`archives/`](archives/) directory.

### Directory Structure & Catalog
Every month, a complete snapshot of all scraped lists currently in `public/` is frozen into a dedicated date-stamped folder:
```text
archives/
├── README.md                      # Catalog index of all available monthly archives
├── 2026-05/                       # May 2026 snapshot (14 lists)
├── 2026-06/                       # June 2026 snapshot (14 lists)
├── 2026-07/                       # July 2026 snapshot (15 lists)
├── 2026-08/                       # August 2026 snapshot (267 lists)
└── 2026-09/                       # September 2026 snapshot (267 lists)
```

### Hosted & Raw Endpoints
Because GitHub Pages deploys the entire repository root (`path: .`), any archived historical list can be accessed or pinned in Radarr:
- **Raw GitHub Endpoint**:
  ```text
  https://raw.githubusercontent.com/Sternpaul/letterboxd-lists/master/archives/YYYY-MM/<list-name>.json
  ```
- **GitHub Pages Endpoint**:
  ```text
  https://sternpaul.github.io/letterboxd-lists/archives/YYYY-MM/<list-name>.json
  ```
  *(e.g. `https://sternpaul.github.io/letterboxd-lists/archives/2026-08/letterboxds-top-500-films.json`)*

### Automated Monthly Workflow (`monthly_archive.yml`) ⏰
- **Schedule**: Triggers automatically on the 1st of every month at 00:00 UTC (`cron: "0 0 1 * *"`).
- **Snapshot Logic**: When executed on the 1st of the month, the workflow automatically snapshots the concluding month (e.g. on October 1st, it archives `archives/2026-09/`), commits the snapshot to `master`, updates `archives/README.md`, redeploys GitHub Pages, and sends a Discord notification.
- **Manual Trigger**:
  1. Go to the **Actions** tab on GitHub.
  2. Select **Monthly Lists Archive** in the left sidebar.
  3. Click **Run workflow**.
  4. (Optional) Enter a custom target month (`YYYY-MM`) or enable the `backfill` checkbox.

### Local Execution & Commands
You can run the archiver locally inside `src/scraper/`:
```bash
# Snapshot current public/ lists into the auto-detected month folder
node archive_monthly.mjs

# Snapshot into a specific target month folder
node archive_monthly.mjs --month 2026-09

# Reconstruct all past historical months retroactively from Git history
node archive_monthly.mjs --backfill
```

### Retroactive Git Backfill ⏳
The script contains a built-in retroactive extraction engine:
- Queries Git's commit tree for historical month milestones (`2026-05-31`, `2026-06-30`, `2026-07-31`, `2026-08-31`).
- Uses `git show <commit>:public/<file>` to extract exact point-in-time lists without switching Git branches or altering the working directory.
- Populates `archives/YYYY-MM/` and automatically compiles `archives/README.md`.
