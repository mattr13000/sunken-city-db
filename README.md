# Sunken City DB

A static website listing the 21 playable classes of the Warcraft III map **Sunken City** (v2.5.2e): specializations, what Mastery does in each one, the 18 talents of each class and their abilities, plus the 32 glyphs and the 169 shop items with their filter categories and recipes. All data is extracted from the map file itself.

Built with [Astro](https://astro.build) as plain static HTML: one page per class (`/classes/rogue/`), a Mastery overview (`/mastery/`), the glyphs (`/glyphs/`) and the shop items with the in-game combinable filters (`/items/?categories=armor,health&match=any`). Hero pages have specialization and ability tiles above the talent table. Use a shared link such as `/classes/hunter/?spec=beast-mastery` to open a specialization. All panels are readable with JavaScript disabled. The shop table shows full effects, prices and recipe links, with type and text filters and sorting within each section. The glyph page lists every effect in one table with type and text filters. Drops & rewards (`/drops/`) lists 296 items with their full effects and sources, with type, class, stat and text filters.

Site search includes every drop and reward by name and opens the matching row. The home Items panel also links to the full list.

## Develop

Requires Node.js 22.23.4 or later.

```sh
npm install
npm run dev       # local dev server
npm test          # Vitest: tooltip rendering, item filter and data integrity
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
```

Project checks run through the harness: `node .harness/run.mjs check` (lint on changed files, then tests), or `node .harness/run.mjs check build`.

## Regenerate the data from a map

The map file is not stored in the repository. Needs Python 3 and Pillow (`pip install Pillow`), and a local Warcraft III (Reforged) installation for the icons of the base game.

```sh
npm run extract -- "path/to/Sunken City v2.5.2e.w3x"
npm run extract -- "path/to/map.w3x" --csv-dir exports   # also write plain-text CSV files
npm run extract -- "path/to/map.w3x" --game-dir "D:/Games/Warcraft III"   # game installed elsewhere
```

This writes `src/data/classes.json`, `glyphs.json`, `items.json` and `drops.json` (tooltips keep their WC3 colour codes) and one 64 px WebP per icon in `public/icons/`, named after its BLP file (`btnplatebar.webp`). Icons from the base game are not in the map: they are read from the game installation (`C:/Program Files (x86)/Warcraft III` by default, `--game-dir` otherwise, `--no-game` to skip). An icon found in neither holds `null` in the data and the site shows a letter instead; in v2.5.2e that is 8 Tidewarrior icons, missing from the game too.

How the extractor reads the map (`tools/extract/`):

- `mpq.py` opens the MPQ archive, including protected maps with encrypted files.
- `objects.py` parses units, items and abilities, merging the Reforged `war3mapSkin.*` text files and resolving the string table.
- `classes.py` reads the hero selection triggers of the JASS script (`Trig_Select_<Str|Agi|Int>_Hero_Actions`), which name each hero, its talent shop items, abilities and specialization ability. It also reads the ability swaps in `Trig_Specialization_Change_*` and includes abilities named by that hero's replacement effects.
- `casc.py` reads files from the local game's CASC storage (classic textures, which Reforged keeps as `.dds`, and the `Units\*` profile files).
- `shop.py` reads the item shop triggers (`Trig_ItemshopGUI_Init_Categories/Items_1/Items_2/Recipes_Actions`) and finds the glyphs.
- `drops.py` reads the map registrations and item tooltips for legendary equipment, epic drops and quest rewards. Review its hand-written source table with each map version. With `--csv-dir`, the extractor also writes `drops.csv`.

Rules worth knowing when the map changes:

- Specializations are the levels of each class's "Specialization" ability, limited by its level count. Higher levels hold old texts the game never reads.
- The talent shop has two pages. The "Next Page" and "Previous Page" items (`I0MD`, `I0MC`) are buttons, not talents, and are skipped.
- A specialization line that mentions Mastery is shown as its Mastery effect.
- Ability tooltips end with an empty "Cooldown:" line that the game fills at runtime; it is dropped.
- Shop items register the sum of their `udg_ShopCategory_*` variables: those are the item's filter categories. In game the filter keeps items with all selected categories, or with any of them once its mode button is toggled. Category names lose their "Stat: " prefix and keep it as the "Stats" group.
- Object data only stores what the map changes. An object that keeps its base icon (Gloves of Haste, the Tinker hero) takes it from the game's `Units\UnitSkin.txt`, `ItemFunc.txt` or `AbilitySkin.txt`.
- Glyphs are the items described as "A generic Glyph.", except "Reset Glyphs". Their type is the coloured first line of the tooltip.

## Project layout

```
src/
  data/*.json           generated by tools/extract, do not edit by hand
  lib/                  data access, item and reference filters, and tooltip rendering (tested)
  scripts/              browser enhancements: menu, hero tiles, item and reference filters
  components/           Sidebar, Icon, Tooltip, HeroPortrait, FilteredReference, ReferenceTable
  layouts/              page shell
  pages/                index, classes/[id], mastery, glyphs, items, drops, version.txt, sitemap.xml
  styles/tokens.css     design tokens, the only place for colour values
public/favicon.svg      site icon
public/icons/           generated by tools/extract
tools/extract/          map extractor (Python)
tools/portraits/        offline idle renderer (Chrome, WebGL, Python, FFmpeg)
tools/check-pages.mjs   built site link, version and search metadata checks
.github/workflows/      GitHub Pages deployment
public/portraits/       generated transparent WebM loops and WebP stills
tests/                  Vitest
.harness/               Mattr Web Harness (workflow, checks, tickets)
```

## Deployment

Set **Settings → Pages → Source** to **GitHub Actions**. Each push to `main` runs
the tests, builds the site and checks links, media and search metadata before publishing
`dist/` to https://mattr13000.github.io/sunken-city-db/. To redeploy, select
**Actions → Deploy to GitHub Pages → Run workflow** on `main`.

Use `/sunken-city-db/` in development and preview too. Run `npm run build` then
`node tools/check-pages.mjs` to verify the output locally. See
[the release checklist](production/release.md) for versioning and recovery.

## Render class previews

Use Python with Pillow, desktop Chrome with WebGL 2 and FFmpeg with libvpx-vp9 on PATH.
The renderer has its own dependencies. The site build only uses the generated files.

```sh
npm ci --prefix tools/portraits --ignore-scripts
python -I -B tools/portraits/render.py "path/to/map.w3x"              # all embedded heroes
python -I -B tools/portraits/render.py "path/to/map.w3x" druid mage   # selected classes
```

Pass `--chrome PATH` for a different Chrome executable, `--angle 28` for the camera azimuth
in degrees or `--zoom 1` for the default framing. The renderer reads the embedded model
and textures, samples one Stand loop at 30 fps and checks each frame for clipping before
encoding. Use `--game-dir PATH` for a non-default Warcraft III installation. The existing
CASC reader resolves textures referenced by the embedded models. The renderer fits the
visible silhouette, excluding additive effects that require a terrain background. Druid
retains its approved framing. Missing textures fail the affected class and the batch
reports errors after processing the remaining classes.

In 2.5.2e, Riggle and Nek'thal use their embedded Exosuit and Ice Shaman forms.
Faina has no embedded model. The batch reports skipped models. Only classes with
both a WebM and WebP under `public/portraits/` display a preview. Remove stale
pairs when updating the map and review the form labels if models change.
