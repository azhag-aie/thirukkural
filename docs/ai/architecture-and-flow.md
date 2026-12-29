# Architecture & Flow

## Data & Runtime Flow
```text
src/data/thirukkural_athikaram_wise.json (133 chapters, 1,330 kurals)
  -> scripts/prepare-universe.mjs (predev/prebuild, Mulberry32 seed=1330133)
     ├── src/data/universe-index.json (93.9KB, bundled static import)
     ├── public/data/kurals/1..133.json (lazy fetch on drawer open, Map-cached)
     ├── public/data/concordance-index.json (90.3KB, lazy fetch on idle/drawer open)
     └── public/data/search-corpus.json (1.81MB, lazy fetch on idle/focus)
  -> scripts/prepare-seo.mjs (predev/prebuild; validated postbuild by validate-seo.mjs)
     ├── public/llms.txt + public/llms-full.txt
     ├── public/md/index.md + public/md/chapter-1..133.md
     └── public/robots.txt + public/sitemap.xml (267 URLs)

src/app/{en,ta}/chapter/[id]/page.tsx (266 SSG pages) -> ChapterPageView + JsonLd
src/app/page.tsx (JsonLd + <noscript> index + UniverseClientLoader [ssr: false])
  -> UniverseExperience (central React state; zero backend/auth)
     ├── UniverseCanvas (persistent <Canvas>, livePositionsRef Float32Array[399])
     │   ├── NodesAndLinks (writes livePositionsRef; InstancedMesh core/halo/hit + calm LineSegments + curved focusArcs + slim beacon + trail + proximity picker)
     │   ├── UniverseBackdrop (GLSL starfield + softened 3-galaxy spiral dust clouds)
     │   ├── GravityGrid (36x36 Gaussian-warped wireframe + 4 virtue rings)
     │   ├── UlluraiMirror (GLSL ripple water + 5 totems + 220 GLSL particles)
     │   ├── LanternOrbit (10 orbiting octahedrons + Fresnel glow + spokes -> projected button refs)
     │   └── CameraRig (reads livePositionsRef; arc lerp; drawer-safe offset; projects clamped focusPinRef, hoverCardRef, and up to 6 neighborPinRefs)
     ├── TopBar (dual-tier Fuse.js search + theme menu + camera reset)
     ├── MoodBar (6 mood chips -> highlight + fly to best chapter/kural)
     ├── ModeDock (4 modes + Universe Lens + Gravity sliders/SVG curve + concordance pill)
     ├── JourneyOverlay (cinematic reel caption strip when playing ?j= journeys)
     ├── NodeTooltip (steady clickable Athikaram preview card w/ 250ms hover grace & Open Chapter CTA)
     └── KuralDrawer (clickable Seer portals, 3-Urai spread ribbon, Recite Chapter, Journey share/SVG/PNG, Related stars)
```

## Key Entrypoints & Signatures
- `scripts/prepare-universe.mjs:main()` -> emits index, 133 chapter shards, and search corpus.
- `scripts/prepare-universe.mjs:wellElevation(x, z)` -> Gaussian well depth (mirrored in `GravityGrid.tsx`).
- `scripts/prepare-seo.mjs` -> generates `llms.txt`, `llms-full.txt`, `public/md/*.md`, `robots.txt`, and `sitemap.xml` using `NEXT_PUBLIC_SITE_URL` + `NEXT_PUBLIC_BASE_PATH`.
- `scripts/validate-seo.mjs` -> `postbuild` check verifying 267 pages, unique titles, JSON-LD blocks, 134 Markdown mirrors, and 267 sitemap URLs.
- `src/lib/paths.ts:dataUrl(path): string` -> prepends `NEXT_PUBLIC_BASE_PATH`, with a cached browser fallback reading `<script src*="/_next/">` pathname prefix when the env var is unset.
- `src/components/scene/NodesAndLinks.tsx`:
  - `isChapterDetached(dependencies, disabledVirtues): boolean` -> `true` when remaining active weight ratio `< 0.48`.
  - Picking: `hitRef` uses tighter `0.72` radius spheres scaled to `0.62` when dimmed, initializes all 133 matrices + covering `THREE.Sphere(0, 0, 0, 72)` on mount, and refreshes `computeBoundingSphere()` after mode/virtue shifts. A zero-allocation screen-space proximity picker on `gl.domElement` handles hover (desktop, `24px`, emitting `onHoverNode(id | null)` only on ID change) and click/tap fallback (`34px` touch, `<= 10px` drag tolerance, skips when direct R3F `onClick` fired within `80ms`).
  - Links & arcs: `lineMaterial` uses `NormalBlending` with low theme-aware opacity; Universe idle displays only the top 50 strongest bridges. `focusNodeId = hoveredId ?? selectedId` lets hover preview curved quadratic Bézier Paal-to-Paal `focusArcs` (up to 36 arcs, 16 segments each) live even while `KuralDrawer` is open. Non-focused edges dim in `helix`, `gravity`, and `ullurai`.
  - Node appearance: highlight white-lerp capped at `0.14` dark / `0.06` light, tighter Fresnel halo, and slim dual orbital rings (`1.48–1.53` / `1.78–1.82`).
- `src/components/scene/UniverseCanvas.tsx:CameraRig` -> flies to `livePositionsRef[idx]`, cancels on `OrbitControls.onStart`, tracks live drifting nodes, and projects clamped DOM transforms (zero React re-renders per frame) for `focusPinRef` (clickable selected pin), `hoverCardRef` (steady preview card avoiding `TopBar`, `ModeDock`, and open drawer), and up to 6 clickable `neighborPinRefs` with `118px × 34px` collision avoidance.
- `src/components/hud/NodeTooltip.tsx` -> `forwardRef` steady clickable preview card showing Paal pill (`onPaal` AA), `#id`, dismiss button, Tamil/English title, `iyal`, Kural range, top 2 concept chips, and `min-h-[44px]` `Open Chapter` button.
- `src/components/hud/TopBar.tsx:loadCorpus()` -> fetches `/data/search-corpus.json` once via `requestIdleCallback` or focus; falls back to instant chapter-level `Fuse` index on error with Retry button.
- `src/components/hud/KuralDrawer.tsx:chapterCache` -> module `Map<number, ChapterDetail>` (max 133 entries).
- `src/lib/speech.ts:speakTamil(text, callbacks?): SpeechResult` -> prefers `ta-in` then `ta*` voice, `rate: 0.88`.
- `src/lib/speech.ts:stopTamilSpeech(): void` / `findTamilVoice(): SpeechSynthesisVoice | null`.

## State & Auth Model
- Auth/DB: None (100% read-only static export, zero cookies/tokens/sessions).
- Global UI state lives in `src/components/UniverseExperience.tsx`: `mode`, `theme`, `selectedId`, `highlightKural`, `hoveredId`, `previewNodeId` (with `250ms` grace via `hoverLeaveTimerRef` and `pointerInCardRef`), `activeLifeStage`, `disabledVirtues: Set<VirtueId>`, `activeMotif`, `activeMood`, `moodHighlightIds`, `trailIds` (max 8), `lanternMode`, `searchHighlightIds`, `resetSignal`, `reducedMotion`.
- Deep link: `?chapter=<1..133>` selects and pushes that chapter into the initial trail on load.
- Keyboard shortcuts (`UniverseExperience.tsx`): `1–4` switch modes | `/` focus search | `Escape` exits `TopBar` dropdown -> `previewNodeId` -> `lanternMode` -> drawer -> motif -> life stage.
- Drawer focus: saves `document.activeElement` on open, focuses Close button, restores trigger focus on close.
