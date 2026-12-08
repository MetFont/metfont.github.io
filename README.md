# MetFont Website

Public website for [MetFont](https://github.com/MetFont/metfont) — 541 WMO/ICAO meteorological symbols as an open-source font.

Live site: https://www.metfont.org (https://metfont.github.io)

## Architecture

The website is built with **Astro 7** (static output) + **Vite 8** + **Vue islands** (`@astrojs/vue`) + **Tailwind CSS 4** (`@tailwindcss/vite`). It is decoupled from the font build: the font repo produces versioned releases; the website downloads and serves them at CI time.

### Release and Deploy Flow

```mermaid
graph TD
    subgraph "Font Repo  (MetFont/metfont)"
        A["Update WorldWeatherSymbols\nsubmodule"] --> B["Bump font/VERSION"]
        B --> C["Push to main"]
        C --> D["build.yml triggers"]
        D --> E["Build pipeline:\n6 font formats + metadata.json"]
        E --> F["GitHub Release\nMetFont-vVERSION.zip"]
    end

    subgraph "Website Repo  (MetFont/metfont.github.io)"
        G["Push to main\nor workflow_dispatch"] --> H["site.yml triggers"]
        H --> I["Download releases/latest"]
        H --> J["Fetch all releases\n-> releases.json"]
        I --> K["Extract fonts + metadata.json\n-> site/public/"]
        K --> L["Astro build (site/dist/)"]
        J --> L
        L --> T["Acceptance tests\n(tests/acceptance/run.mjs)"]
        T --> M["Deploy GitHub Pages\nwww.metfont.org"]
    end

    F -.->|"GitHub API"| I
```

### Version Flow

`font/VERSION` is the single source of truth for the font version. It propagates through the entire pipeline:

| Artifact | Source | Format |
|----------|--------|--------|
| Font binary (nameID 5) | `font/VERSION` | `Version 1.0.1` |
| `metadata.json` field `version` | `font/VERSION` | `1.0.1` |
| `icons.json` field `props.version` | `font/VERSION` | `001.000` (nanoemoji) |
| Package zip filename | `font/VERSION` | `MetFont-v1.0.1.zip` |
| GitHub Release tag | `font/VERSION` | `v1.0.1` |
| Website header badge | `metadata.json` | `v1.0.1` |
| Website version history | `releases.json` | All releases with dates |

### Font Release Process

1. Update the WorldWeatherSymbols submodule in the font repo
2. Bump `font/VERSION` (e.g. `1.0.0` to `1.0.1`)
3. Push to main — CI builds fonts and creates a GitHub Release automatically
4. Trigger a website rebuild: `gh workflow run site.yml --repo MetFont/metfont.github.io`

The website CI downloads the latest release from the font repo, extracts fonts and metadata, fetches the full release history, builds the Astro site, runs acceptance tests, and deploys.

## Structure

```
site/               Astro 7 + Vue + Tailwind 4 application
  astro.config.mjs  Astro configuration (static output, Vue, Sitemap, Tailwind Vite)
  components/       Vue UI sections and detail views
  src/
    components/     MetFontApp.vue (root Vue island)
    content/        Typed Markdown content collections (pages/)
    content.config.ts Content collection schema (astro/loaders + astro/zod)
    layouts/        BaseLayout.astro (SEO, favicons, zero-FOUC theme script)
    pages/          Astro routes (index.astro, 404.astro)
    styles/         global.css (Tailwind 4 + design tokens for dark/light themes)
  public/           Static assets served as-is (CNAME, logos, favicons, fonts)
  package.json      Astro, Vue, and Tailwind 4 dependencies

tests/
  acceptance/
    run.mjs         Build and output acceptance test suite

.github/workflows/
  site.yml          GitHub Actions: download font release -> build -> test -> deploy
```

## Build & Test

The site downloads the pre-built font package (fonts + `metadata.json`) from the [MetFont releases](https://github.com/MetFont/metfont/releases/latest) at CI time. No font build tooling is needed locally.

```bash
cd site
npm install
npm run build   # builds into site/dist/
npm run dev     # dev server with hot reload
```

Run acceptance tests from the repository root:

```bash
SKIP_BUILD=1 node tests/acceptance/run.mjs
```

For local development, you can manually download the font package and extract it to `site/public/`:

```bash
# Download latest release
curl -sL $(curl -sL https://api.github.com/repos/MetFont/metfont/releases/latest \
  | python3 -c "import sys,json; print(next(a['browser_download_url'] for a in json.load(sys.stdin)['assets'] if a['name'].endswith('.zip')))") \
  -o MetFont.zip
unzip -o MetFont.zip -d /tmp/metfont-release
cp /tmp/metfont-release/*.woff2 /tmp/metfont-release/*.ttf /tmp/metfont-release/*.otf site/public/
cp /tmp/metfont-release/metadata.json site/public/
```

## Font Assets

Fonts and `metadata.json` are downloaded from `releases/latest` during CI and placed in `site/public/`. They are not committed to the repo.

## Theme

The site uses CSS design tokens (`:root` dark default, `:root.light` light mode) in `site/src/styles/global.css` with an inline `<head>` script in `BaseLayout.astro` for zero-FOUC theme initialization. The font (`MetFont`) is loaded via `@font-face` pointing to `/MetFont-glyf.woff2`.
