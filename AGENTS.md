# AGENTS.md — Thirukkural 3D Universe

Static-export Next.js 15 app visualizing 133 Athikarams / 1,330 Kurals across 4 persistent 3D WebGL views.

## Stack
- Runtime/UI: Next.js `15.5.31` (App Router, `output: "export"`), React `19.3.1`, TypeScript `5.9.3` (strict), Tailwind CSS `4.3.5`
- 3D/Search/Icons: Three.js `0.174.0`, `@react-three/fiber` `9.8.2`, `@react-three/drei` `10.7.9`, `fuse.js` `7.5.0`, `lucide-react` `0.487.0`
- Node/npm verified: `v26.15.0` / `npm.cmd` `11.21.3`

## Command Matrix
| Task | Command | Notes |
| :--- | :--- | :--- |
| Install | `npm.cmd install --no-audit --no-fund` | Node/npm lockfile: `package-lock.json` |
| Prep Data | `npm.cmd run prepare-data` | Runs `scripts/prepare-universe.mjs` and `scripts/prepare-seo.mjs` |
| Dev | `npm.cmd run dev` | Auto-runs `predev` -> `prepare-universe.mjs` + `prepare-seo.mjs` |
| Build | `npm.cmd run build` | Auto-runs `prebuild` -> static export `out/` -> `postbuild` (`validate-seo.mjs`) |
| Typecheck | `npm.cmd run typecheck` | `tsc --noEmit` |
| Preview | `npx.cmd serve out` | Serves static export locally |
| Lint / Test | *(none configured)* | No ESLint/Vitest/Jest in repo |

## Repo Map
- `next.config.ts` -> `output: "export"`, `trailingSlash: true`, `images.unoptimized: true`, `reactStrictMode: false`
- `scripts/prepare-universe.mjs` -> deterministic pre-build 3D generator (`universe-index.json`, `public/data/kurals/*.json`, `search-corpus.json`, `concordance-index.json`, `prosody-index.json`)
- `scripts/prepare-seo.mjs` -> generates `llms.txt`, `llms-full.txt`, `public/md/*.md`, `robots.txt`, `sitemap.xml`
- `scripts/validate-seo.mjs` -> `postbuild` validator (JSON-LD, meta, `hreflang`, `.md` mirrors, 267 sitemap URLs)
- `src/app/layout.tsx` -> `Noto_Serif_Tamil` + `Inter`, bilingual OG/Twitter metadata, `data-theme="cosmic-dark"`
- `src/app/icon.svg` -> app favicon/icon
- `src/app/globals.css` -> Tailwind v4 + CSS tokens for 4 themes + layout vars + glass classes + reduced-motion
- `src/app/page.tsx` -> Server Component (`JsonLd` + zero-JS `<noscript>` index + `UniverseClientLoader`)
- `src/app/{en,ta}/chapter/[id]/page.tsx` -> 266 pre-rendered SSG bilingual chapter pages (`ChapterPageView`)
- `src/types/universe.ts` -> shared TS types
- `src/lib/{themes,moods,speech,paths,site,chapters,gravity,journey,canonical-ribbon,prosody,scholar-simplex,polarity}.ts` -> themes, moods, TTS/Seer beat clock, subpath URLs (with runtime `/_next/` fallback), Wikidata SEO constants, SSG loader, gravity math, shareable URL/SVG/PNG journeys, and pure Atlas adapters
- `src/components/UniverseClientLoader.tsx` -> `ssr: false` dynamic loader + animated orbital loading screen
- `src/components/UniverseExperience.tsx` -> central client state, `250ms` hover-grace preview, keyboard shortcuts, connected-chapter lookup, lazy concordance/prosody fetch, and `combinedHighlightIds` intersection
- `src/components/seo/{ChapterPageView,JsonLd}.tsx` -> bilingual static chapter view and Schema.org JSON-LD injector
- `src/components/scene/UniverseCanvas.tsx` -> single persistent `<Canvas>`, `OrbitControls`, `CameraRig`, clamped clickable `focusPin` + hover preview anchor + up to 6 neighbor mini-pins + lantern badges + `exportProjectionRef` snapshot
- `src/components/scene/NodesAndLinks.tsx` -> `InstancedMesh` (133) + Fresnel halos + tight hit shells (`0.72`) w/ covering `boundingSphere` & proximity picker + Universe `lens` (`paal | spread | voice`) + calm `NormalBlending` links + curved Bézier `focusArcs` / live concordance rays + slim dual beacon + trail
- `src/components/scene/{UniverseBackdrop,GravityGrid,UlluraiMirror,LanternOrbit}.tsx` -> 4-world scenery + shockwaves + 10-Kural orbit (`intraLinks` chords & `4+3`/`5+3` cadence halo)
- `src/components/hud/{TopBar,MoodBar,ModeDock,NodeTooltip,KuralDrawer,JourneyOverlay,AtlasPanel,IyalArcRibbon,AcousticLoom,ScholarSimplex,EthicsMirror}.tsx` -> frosted-glass HUD, steady clickable preview card, commentary drawer, journey reel overlay, and unified 4-tab Thirukkural Atlas
- `public/.nojekyll` + `.github/workflows/deploy.yml` -> sole GitHub Pages static deploy pipeline (sets `NEXT_PUBLIC_BASE_PATH` and `NEXT_PUBLIC_SITE_URL`)

## Strict Invariants
- NEVER unmount `<Canvas>` on mode switch; morph nodes via `useFrame` `lerp`.
- Zero allocations inside `useFrame`; reuse module/memoized `THREE.Vector3` / `Object3D` / `Color` / `Float32Array`.
- Always write/read live node positions via `livePositionsRef`.
- Keep `hitRef.boundingSphere` initialized and refreshed on mode/virtue changes (Three.js `InstancedMesh.raycast()` caches the first bounding sphere).
- Never use Tailwind `dark:` variant; use `[data-theme]` CSS vars (`--surface-inner`, `--on-accent`, `--warning-text`, `--swatch-border`).
- Layer order: `TopBar` `z-50` > `NodeTooltip` `z-[45]` > `KuralDrawer` `z-40` > `ModeDock`/`MoodBar` `z-20` > badges `z-20`/`z-10`.
- Pair all colored pill text with `onPaal` / `--on-accent` (WCAG AA `>= 4.5:1`).
- Use `npm.cmd`/`npx.cmd` on Windows; keep `<article>` non-interactive (use inner `<button>`).
- Never edit generated outputs (`src/data/universe-index.json`, `public/data/`, `public/md/`, `public/llms.txt`, `public/llms-full.txt`, `public/robots.txt`, `public/sitemap.xml`, `out/`) by hand; edit `scripts/prepare-universe.mjs` or `scripts/prepare-seo.mjs`.
- Keep data shard budgets enforced in `scripts/prepare-universe.mjs`: `concordance-index.json <= 250KB` (`90.3KB`) and `prosody-index.json <= 40KB` (`9.3KB`).
- Route Atlas highlight sets through `combinedHighlightIds` in `UniverseExperience.tsx` (reuses `searchHighlightIds` without modifying `<Canvas>` internals).
- Keep `focusgroup="toolbar wrap"` paired with the `!('focusGroup' in HTMLElement.prototype)` roving-tabindex fallback and style active toggle pills from `aria-[pressed=true]:`.
- Disclose `sourcePaal` (`காமத்துப்பால்`) alongside `இன்பத்துப்பால்` in structural views.
- Never run `npm.cmd run build` while `npm.cmd run dev` is running (shared `.next/` directory).
- Keep `.github/workflows/deploy.yml` as the only GitHub Pages workflow (do not add GitHub's template `nextjs.yml`).
- Preserve `prefers-reduced-motion` checks across CSS and `useFrame` loops.

## Context Routing
- 3D scene / camera / state / data flow -> `docs/ai/architecture-and-flow.md`
- JSON schemas / API endpoints / internal exports -> `docs/ai/api-and-schemas.md`
- Windows traps / coupling / theme & deploy pitfalls -> `docs/ai/gotchas-and-env.md`
