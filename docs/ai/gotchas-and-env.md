# Gotchas & Environment

## Env Contract
| VAR_NAME | Required? | Purpose | Source File |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_BASE_PATH` | Optional | Subpath prefix for GitHub Pages (`""` locally/custom domain; set by `actions/configure-pages@v5` in `.github/workflows/deploy.yml`) | `next.config.ts`, `src/lib/paths.ts`, `src/lib/site.ts`, `scripts/prepare-seo.mjs` |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical origin for `sitemap.xml`, `robots.txt`, `llms.txt`, JSON-LD (`http://localhost:4173` fallback locally; `steps.pages.outputs.origin` in CI) | `src/lib/site.ts`, `scripts/prepare-seo.mjs` |

## Coupling & Ripple Effects
- Shared `wellElevation` helper (`src/lib/gravity.ts`) now drives both `GravityGrid.tsx` and `NodesAndLinks.tsx`; keep Gaussian constants (`depth`, `radius`, `0.62` sigma) synced with `scripts/prepare-universe.mjs:wellElevation`.
- Adding/editing a theme in `src/lib/themes.ts` -> MUST add matching `[data-theme="..."]` CSS tokens (`--bg`, `--fg`, `--accent`, `--on-accent`, `--aram/porul/inbam`, `--on-aram/porul/inbam`, `--surface-inner`, `--warning-text`, `--swatch-border`) in `src/app/globals.css`.
- Changing drawer width or TopBar height -> update `--topbar-offset`, `--drawer-width`, `--drawer-clearance` in `src/app/globals.css` (shared by `KuralDrawer`, `MoodBar`, `ModeDock`) **and** safe bounds in `src/components/scene/UniverseCanvas.tsx:CameraRig` (`safeTop`, `safeBottom`, `safeRight`).
- Changing `UlluraiMotif` / `GravityWell` positions or chapter IDs -> re-run `npm.cmd run prepare-data`.

## Known Traps
- **Duplicate GitHub Pages workflow (fixed in `86444b0`):** Never add GitHub's template `.github/workflows/nextjs.yml` alongside `deploy.yml`. `configure-pages@v5` with `static_site_generator: next` injects `basePath` for `_next/static/` only — NOT `NEXT_PUBLIC_BASE_PATH` — causing `/logo.svg`, `/data/kurals/*.json`, and `/data/search-corpus.json` to 404 on subpath deploys.
- **Subpath deploy & fallback:** Always route `/data/...` and `/logo.svg` fetches through `src/lib/paths.ts:dataUrl()`. If `NEXT_PUBLIC_BASE_PATH` is unset in a subpath deploy, `resolveBasePath()` inspects `<script src*="/_next/">` to recover the prefix at runtime. Keep `public/.nojekyll` so GitHub Pages serves `_next/static/`.
- **Three.js `InstancedMesh` stale `boundingSphere`:** Three.js `0.174.0` computes `InstancedMesh.boundingSphere` once on the first raycast (while uninitialized instances sit at identity `(0, 0, 0)`). Always initialize `hitRef` matrices on mount, set a covering `boundingSphere` (`radius: 72`), and refresh `computeBoundingSphere()` after mode/virtue shifts.
- **Overlapping hit spheres across modes:** At radius `1.02`, pairs overlap heavily (`gravity`: 43, `helix`: 28, `ullurai`: 11, `universe`: 7). `NodesAndLinks.tsx` uses radius `0.72` (dimmed nodes scaled to `0.62`) plus a screen-space proximity picker that prioritizes visible/active nodes and defers to R3F mesh clicks (`UlluraiMirror` totems, `LanternOrbit` lanterns) via an `80ms` click timestamp.
- **Raycast invisible hit mesh:** Never set `visible={false}` on `NodesAndLinks.tsx` `hitRef` (Three.js skips raycasting hidden meshes); use `opacity: 0, depthWrite: false, colorWrite: false`.
- **Shared `.next/` build-while-dev trap:** Stop `npm.cmd run dev` before running `npm.cmd run build`; concurrent runs corrupt `.next/` artifacts.
- **SEO output origin:** `scripts/prepare-seo.mjs` writes gitignored files (`public/md/`, `llms.txt`, `llms-full.txt`, `robots.txt`, `sitemap.xml`) using `NEXT_PUBLIC_SITE_URL` + `NEXT_PUBLIC_BASE_PATH` (`http://localhost:4173` locally, `https://azhag-aie.github.io/thirukkural` in CI).
- **Additive line clutter:** All 190 `conceptLinks` have `crossPaal: true`. Rendering all 190 with `AdditiveBlending` creates bright white crisscross noise. Keep background lines on `NormalBlending` (top 50 idle) and reserve `AdditiveBlending` for focused curved `focusArcs` on dark themes.
- **Tamil TTS:** `src/lib/speech.ts` depends on OS-installed `ta-IN` voice; browsers without it emit a graceful fallback notice.
- **Mobile 375px `LanternOrbit`:** Fixed `ORBIT_RADIUS = 3.85` shows ~7/10 `#kural` badges simultaneously in portrait; `0.13 rad/s` spin reveals the rest.
- **WebGL StrictMode:** `next.config.ts` sets `reactStrictMode: false` to avoid double context init/teardown issues.
- **Windows PowerShell:** ExecutionPolicy blocks `npm.ps1`/`npx.ps1`. Use `npm.cmd` / `npx.cmd`.
- **Theme / contrast root cause:** `dark:` tracks OS `prefers-color-scheme` rather than `[data-theme]`; dark-theme Paal hues (`#f59e0b`, `#10b981`, `#fbbf24`, `#2dd4bf`) fail AA with white text (`1.67–2.54:1`).
