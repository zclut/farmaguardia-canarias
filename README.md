<div align="center">

<img src="public/icon.svg" width="88" alt="">

# Farmacias de guardia · Canarias

**Find the on-duty pharmacy near you in the eight Canary Islands, and how to get there.**

[![Update and deploy](https://github.com/zclut/farmaguardia-canarias/actions/workflows/deploy.yml/badge.svg)](https://github.com/zclut/farmaguardia-canarias/actions/workflows/deploy.yml)
[![Licence: authorisation required](https://img.shields.io/badge/licence-authorisation%20required-075fa6)](LICENSE)
[![Astro 7](https://img.shields.io/badge/Astro-7-ffcc00)](https://astro.build/)

[**Open the site**](https://zclut.github.io/farmaguardia-canarias/) · [Data sources](docs/sources.md) · [Report an error](https://github.com/zclut/farmaguardia-canarias/issues)

<img src="docs/images/desktop.png" width="860" alt="On-duty pharmacies in La Orotava and Los Realejos, next to a map with the pharmacy's position">

</div>

> [!IMPORTANT]
> Shifts can change: always call the pharmacy before you go. This is an independent project, not affiliated with any pharmacists' association. In an emergency, call **112**.

## On your phone

| Choose your island | Use your location | See the map | Dark mode |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/mobile-home.png" width="200" alt="Home page with the island and zone selectors"> | <img src="docs/images/mobile-near.png" width="200" alt="Pharmacies in Gran Canaria sorted by distance"> | <img src="docs/images/mobile-map.png" width="200" alt="Map with a selected pharmacy and its card below"> | <img src="docs/images/mobile-dark.png" width="200" alt="Zone page in dark mode"> |

## Features

- **Open or on call, at a glance.** Green means open; yellow means call first. Each card shows when the shift ends and how long is left.
- **Map first on mobile**, with the list below it. Move the map and tap "Buscar en esta zona" to list only that area.
- **On duty now**, today, tomorrow or on any published date, with the hours of each shift.
- **Sorted by distance.** Your location never leaves your device.
- **Call or get directions** in one tap, plus a map you can zoom and move.
- **Works offline.** Install it as an app; it shows the last saved shifts and their date.
- **Updates itself** every day with GitHub Actions.
- **No guessing.** Data that fails validation is not shown; the site links to the official source instead.
- **No cookies, no analytics.**

## How often the data updates

| When (UTC) | What happens |
|---|---|
| Every day, 05:23 | Checks both sources and republishes the site |
| 25th to 31st, also 17:23 | Second check, to pick up next month's shifts |
| Mondays, 05:23 | Downloads every Tenerife PDF again, to catch corrections |

GitHub may start these runs late. Each page shows, under its title, when its source was last downloaded. The change of shift itself does not depend on these runs: your browser works it out from the current time.

Built with Astro, TypeScript, Tailwind CSS and Leaflet.

## Development

Requires [pnpm](https://pnpm.io/), which downloads the project's Node version by itself.

| Command | What it does |
|---|---|
| `pnpm install` | Installs the dependencies |
| `pnpm start` | Builds the site and serves it at `http://localhost:4321` |
| `pnpm dev` | Development server |
| `pnpm update-shifts` | Downloads, parses and validates the shifts. Warnings go to `local/report.txt` |
| `pnpm test` | Tests for the PDF parser and the validation |
| `pnpm e2e` | Browser tests in Chrome. Run `pnpm start` first |
| `pnpm build` | Type-checks and builds into `dist/`. Only includes sources with `PERMISO_COFTF=si` or `PERMISO_COFLP=si` |

## Structure

| Folder | Contents |
|---|---|
| `src/` | The site |
| `scripts/` | Download, parsing and validation |
| `data/` | Latest validated shifts and map positions |
| `docs/sources.md` | Data sources and their terms (in Spanish) |
| `tests/` | Browser tests |

## Deployment

The `Update and deploy` workflow publishes to GitHub Pages. In **Settings > Pages**, set **Source** to **GitHub Actions**.

- It runs on the [schedule above](#how-often-the-data-updates), by hand from **Actions**, and on every push to `main`. A push republishes the site without downloading new shifts.
- It overwrites `data/shifts.json` with the shifts still in force.
- If a zone fails, its previous shifts are kept until the dates they covered.
- Doubtful data opens an issue, which closes once resolved.

`SITE_URL` and `BASE_PATH` set the address and subfolder. The workflow fills them in. Downloads identify themselves with the repository address, or with the `CONTACTO` repository variable if you set one.

## Licence

You can read the code, but you need written authorisation to copy or reuse it: see the [licence](LICENSE). To request it, [open an issue](https://github.com/zclut/farmaguardia-canarias/issues). The data has its own terms: see [NOTICE.md](NOTICE.md).
