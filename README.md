<p align="center">
  <img src="public/logo.svg" alt="Thirukkural 3D Universe Logo" width="110" height="110" />
</p>

# திருக்குறள் பிரபஞ்சம் (Thirukkural 3D Universe)

Interactive, statically exported Next.js 15 + Three.js web application visualizing all **133 Athikarams** and **1,330 Kurals** across four persistent 3D WebGL worlds with zero `<canvas>` remounts.

## Features
- **Four 3D Views:** Cosmic Universe (3 spiral/binary galaxies with `Paal` / `Spread` / `Voice` coloring lenses, calm idle bridges, and curved Paal-to-Paal focus arcs), 3D Life Helix (5 lifecycle stages), Kural Gravity Wells (continuous virtue sliders, radial shockwaves, soft top-3 affinities, and 1D stability curve), and Ullurai Nature-to-Ethics Mirror (animated water + particle totems).
- **Thirukkural Atlas (`அட்லஸ் / Atlas`):** Unified 4-tab analytical sheet synced bidirectionally with the 3D `<Canvas>`:
  - **Spine (`வரிசை`):** Canonical 1–133 *Iyal* arc ribbon exposing 13 Iyals, lone hinges (`#38`, `#76`), `காமத்துப்பால்` source labeling, `77` zero-`conceptLinks` orphan chapters, recovered same-Paal `"கடல்"` bridges, and `+53` Helix displacement.
  - **Prosody (`ஓசை`):** 133×10 Acoustic Loom matrix (*Edugai*, *Monai*, repeat-word echoes, *Iyaibu*, and the 3 `5+3` sandhi meter breaks) with stacked opening-word microscope and `ta-IN` playback.
  - **Scholars (`உரை`):** Zoomed `3.2×` equilateral ternary simplex showing `mv`/`kl`/`sp` balance, `46` near-ties (`<1.5%`), `0/25` Mu.Va. dominance in `Inbam`, and `(` gloss / `?` question style markers.
  - **Ethics (`நெறி`):** Diverging Tamil-stem (`186`) vs English-proxy (`463`) negation strip, `23` `-ாமை`/`-ன்மை` chapters, `54` word-bounded *Uvamai* simile diamonds, and `12` mirror chapter pairs.
- **Word Concordance & Discovery:** Clickable Tamil Seer portals (`969` terms, `724` aliases, A×B intersection rays), clickable Athikaram hover preview card (`250ms` hover grace), up to 6 clickable connected-neighbor mini-pins, live drifting node flight, drawer-safe framing, slim dual orbital beacon, Star-to-Star Hop + breadcrumb trail, Mood Picker (`மனநிலை`), **10-Lantern Close-Up Orbit** (`intraLinks` chords + `4+3`/`5+3` Seer cadence beat halo), Compare All 3 Tamil commentaries (`மு.வ.`, `கலைஞர்`, `சாலமன் பாப்பையா`), Fuse.js fuzzy search, 4 themes, and Web Speech (`ta-IN`) recitation.
- **Shareable URLs & Postcards:** Persists `?j=` journey reels (with SVG/PNG postcard export and starter journeys on SSG pages), `?atl=1&tab=spine|prosody|scholars|ethics` (plus legacy `?rib=1&rl=` alias), and `?chapter={id}`.
- **Bilingual SSG & SEO:** 266 pre-rendered chapter pages (`/en/chapter/{id}/`, `/ta/chapter/{id}/`), JSON-LD structured data, Markdown mirrors (`public/md/*.md`), `llms.txt` / `llms-full.txt`, `robots.txt`, and `sitemap.xml` (267 URLs).

## Keyboard Shortcuts
- `1`–`4`: Switch between Universe, Life Helix, Gravity Wells, and Ullurai Mirror
- `/`: Focus fuzzy search
- Atlas scrubber (`Spine` / `Prosody`): `ArrowLeft`/`ArrowRight` (and `ArrowUp`/`ArrowDown` in `Prosody`), `PageUp`/`PageDown`, `Home`/`End`, `Enter`/`Space`
- `Escape`: Dismiss in order — `TopBar` dropdown → hover preview card → journey reel → recitation → active concordance terms → active Iyal filter → active Atlas tab filter → Atlas panel → `LanternOrbit` → `KuralDrawer` → active motif → active life stage

## Local Development

Requirements: Node.js `>= 20` (on Windows PowerShell, use `npm.cmd` / `npx.cmd`).

```bash
npm install --no-audit --no-fund
npm run dev
```

`predev` and `prebuild` automatically run `scripts/prepare-universe.mjs` and `scripts/prepare-seo.mjs` (generating gitignored data and SEO outputs under `public/`).

Typecheck and build the static export (`out/`):

```bash
npm run typecheck
npm run build
npx serve out
```

> Stop `npm run dev` before running `npm run build` because Next.js shares the `.next/` directory.

## Deploy to GitHub Pages

1. Push this repository to `main`.
2. In GitHub: **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. The workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) is the **sole** Pages workflow. It sets `NEXT_PUBLIC_BASE_PATH` and `NEXT_PUBLIC_SITE_URL`, runs `typecheck` and `build` (including `postbuild` SEO validation), preserves `_next/` via `.nojekyll`, and publishes `out/`.

To test a subpath build locally:
```powershell
$env:NEXT_PUBLIC_BASE_PATH="/thirukkural"
$env:NEXT_PUBLIC_SITE_URL="https://azhag-aie.github.io"
npm.cmd run build
Remove-Item Env:NEXT_PUBLIC_BASE_PATH, Env:NEXT_PUBLIC_SITE_URL
```

## Troubleshooting
- **Broken logo or data fetch 404 on GitHub Pages:** Confirm only `.github/workflows/deploy.yml` exists (a template `nextjs.yml` omits `NEXT_PUBLIC_BASE_PATH`). `src/lib/paths.ts` routes `/data/kurals/*.json`, `/data/search-corpus.json`, `/data/concordance-index.json`, `/data/prosody-index.json`, and `/logo.svg` with a client-side `/_next/` prefix fallback.
- **No Tamil audio recitation:** Web Speech (`ta-IN`) requires an OS-installed Tamil voice; browsers without one show a graceful fallback notice.

## Project Documentation
- Agent context entrypoint: [`AGENTS.md`](AGENTS.md)
- Deep context modules: [`docs/ai/`](docs/ai/)
