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
| Prep Data | `npm.cmd run prepare-data` | Runs `scripts/prepare-universe.mjs` |
| Dev | `npm.cmd run dev` | Auto-runs `predev` -> `prepare-universe.mjs` |
| Build | `npm.cmd run build` | Auto-runs `prebuild` -> static export `out/` |
| Typecheck | `npm.cmd run typecheck` | `tsc --noEmit` |
| Preview | `npx.cmd serve out` | Serves static export locally |
| Lint / Test | *(none configured)* | No ESLint/Vitest/Jest in repo |

## Repo Map
- `next.config.ts` -> `output: "export"`, `trailingSlash: true`, `images.unoptimized: true`, `reactStrictMode: false`
- `scripts/prepare-universe.mjs` -> deterministic pre-build 3D generator (`universe-index.json`, `public/data/`)
- `scripts/prepare-seo.mjs` -> generates `llms.txt`, `llms-full.txt`, `public/md/*.md`, `robots.txt`, `sitemap.xml`
- `scripts/validate-seo.mjs` -> `postbuild` validator (JSON-LD, meta, `hreflang`, `.md` mirrors, 267 sitemap URLs)
- `src/app/layout.tsx` -> `Noto_Serif_Tamil` + `Inter`, bilingual OG/Twitter metadata, `data-theme="cosmic-dark"`
- `src/app/globals.css` -> Tailwind v4 + CSS tokens for 4 themes + layout vars + glass classes + reduced-motion
- `src/app/page.tsx` -> Server Component (`JsonLd` + zero-JS `<noscript>` index + `UniverseClientLoader`)
- `src/app/{en,ta}/chapter/[id]/page.tsx` -> 266 pre-rendered SSG bilingual chapter pages (`ChapterPageView`)
- `src/types/universe.ts` -> shared TS types
- `src/lib/{themes,moods,speech,paths,site,chapters}.ts` -> themes, moods, TTS, subpath URLs, Wikidata SEO constants, SSG loader
- `src/components/UniverseExperience.tsx` -> central client state, keyboard shortcuts, connected-chapter lookup
- `src/components/scene/UniverseCanvas.tsx` -> single persistent `<Canvas>`, `OrbitControls`, `CameraRig`, projected `focusPin` + lantern badges
- `src/components/scene/NodesAndLinks.tsx` -> `InstancedMesh` (133) + Fresnel halos + hit shells + dynamic `LineSegments` + beacon + trail
- `src/components/scene/{UniverseBackdrop,GravityGrid,UlluraiMirror,LanternOrbit}.tsx` -> 4-world scenery + 10-Kural orbit
- `src/components/hud/{TopBar,MoodBar,ModeDock,NodeTooltip,KuralDrawer}.tsx` -> frosted-glass HUD & commentary drawer
- `public/.nojekyll` + `.github/workflows/deploy.yml` -> GitHub Pages static deploy pipeline

## Strict Invariants
- NEVER unmount `<Canvas>` on mode switch; morph nodes via `useFrame` `lerp`.
- Zero allocations inside `useFrame`; reuse module/memoized `THREE.Vector3` / `Object3D` / `Color` / `Float32Array`.
- Always write/read live node positions via `livePositionsRef`.
- Never use Tailwind `dark:` variant; use `[data-theme]` CSS vars (`--surface-inner`, `--on-accent`, `--warning-text`, `--swatch-border`).
- Layer order: `TopBar` `z-50` > `NodeTooltip` `z-[45]` > `KuralDrawer` `z-40` > `ModeDock`/`MoodBar` `z-20` > badges `z-20`/`z-10`.
- Pair all colored pill text with `onPaal` / `--on-accent` (WCAG AA `>= 4.5:1`).
- Use `npm.cmd`/`npx.cmd` on Windows; keep `<article>` non-interactive (use inner `<button>`).
- Never edit generated outputs (`src/data/universe-index.json`, `public/data/`, `out/`) by hand; edit `scripts/prepare-universe.mjs`.
- Preserve `prefers-reduced-motion` checks across CSS and `useFrame` loops.

## Context Routing
- 3D scene / camera / state / data flow -> `docs/ai/architecture-and-flow.md`
- JSON schemas / API endpoints / internal exports -> `docs/ai/api-and-schemas.md`
- Windows traps / coupling / theme & deploy pitfalls -> `docs/ai/gotchas-and-env.md`
