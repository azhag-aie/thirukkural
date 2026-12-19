# Gotchas & Environment

## Env Contract
| VAR_NAME | Required? | Purpose | Source File |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_BASE_PATH` | Optional | Subpath prefix for GitHub Pages (`""` locally/custom domain; set by `actions/configure-pages@v5` in CI) | `next.config.ts`, `src/lib/paths.ts`, `src/lib/site.ts` |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical origin for `sitemap.xml`, `robots.txt`, `llms.txt`, JSON-LD (`http://localhost:4173` fallback locally; `steps.pages.outputs.origin` in CI) | `src/lib/site.ts`, `scripts/prepare-seo.mjs` |

## Coupling & Ripple Effects
- Changing Gaussian well formula (`depth`, `radius`, `0.62` sigma) in `scripts/prepare-universe.mjs:wellElevation` -> MUST update `src/components/scene/GravityGrid.tsx` identically or nodes float/sink off the wireframe.
- Adding/editing a theme in `src/lib/themes.ts` -> MUST add matching `[data-theme="..."]` CSS tokens (`--bg`, `--fg`, `--accent`, `--on-accent`, `--aram/porul/inbam`, `--on-aram/porul/inbam`, `--surface-inner`, `--warning-text`, `--swatch-border`) in `src/app/globals.css`.
- Changing drawer width or TopBar height -> update `--topbar-offset`, `--drawer-width`, `--drawer-clearance` in `src/app/globals.css` (shared by `KuralDrawer`, `MoodBar`, `ModeDock`).
- Changing `UlluraiMotif` / `GravityWell` positions or chapter IDs -> re-run `npm.cmd run prepare-data`.

## Known Traps
- **Subpath deploy:** Always route `/data/...` fetches through `src/lib/paths.ts:dataUrl()`. Keep `public/.nojekyll` so GitHub Pages serves `_next/static/`.
- **Raycast invisible hit mesh:** Never set `visible={false}` on `NodesAndLinks.tsx` `hitRef` (Three.js skips raycasting hidden meshes); use `opacity: 0, depthWrite: false, colorWrite: false`.
- **Tamil TTS:** `src/lib/speech.ts` depends on OS-installed `ta-IN` voice; browsers without it emit graceful fallback notice.
- **Mobile 375px `LanternOrbit`:** Fixed `ORBIT_RADIUS = 3.85` shows ~7/10 `#kural` badges simultaneously in portrait; `0.13 rad/s` spin reveals the rest.
- **WebGL StrictMode:** `next.config.ts` sets `reactStrictMode: false` to avoid double context init/teardown issues.
- **Windows PowerShell:** ExecutionPolicy blocks `npm.ps1`/`npx.ps1`.
- **Theme / contrast root cause:** `dark:` tracks OS `prefers-color-scheme` rather than `[data-theme]`; dark-theme Paal hues (`#f59e0b`, `#10b981`, `#fbbf24`, `#2dd4bf`) fail AA with white text (`1.67–2.54:1`).
