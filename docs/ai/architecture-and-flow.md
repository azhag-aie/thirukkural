# Architecture & Flow

## Data & Runtime Flow
```text
src/data/thirukkural_athikaram_wise.json (133 chapters, 1,330 kurals)
  -> scripts/prepare-universe.mjs (predev/prebuild, Mulberry32 seed=1330133)
     ├── src/data/universe-index.json (123.8KB, bundled static import, git-tracked)
     ├── public/data/kurals/1..133.json (lazy fetch on drawer/microscope/reel, Map-cached)
     ├── public/data/concordance-index.json (90.3KB, lazy fetch on idle/drawer/concordance)
     ├── public/data/prosody-index.json (9.3KB, lazy fetch on Prosody tab open, cached)
     └── public/data/search-corpus.json (1,811.7KB, lazy fetch on idle/focus)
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
     │   ├── GravityGrid (36x36 Gaussian-warped wireframe + 4 virtue rings + shockwaves crossing 0.5)
     │   ├── UlluraiMirror (GLSL ripple water + 5 totems + 220 GLSL particles)
     │   ├── LanternOrbit (10 orbiting octahedrons + intraLinks chords + front-facing rotation + 4+3/5+3 cadence beat halo)
     │   └── CameraRig (reads livePositionsRef; arc lerp; drawer-safe offset; exportProjectionRef; projects focusPinRef, hoverCardRef, neighborPinRefs[6])
     ├── TopBar (dual-tier Fuse.js search + theme menu + camera reset)
     ├── MoodBar (6 mood chips -> highlight + fly to best chapter/kural)
     ├── ModeDock (4 modes + Atlas toggle + Universe Lens + Gravity sliders/SVG curve + concordance pill + ribbonSlot)
     │   └── AtlasPanel (unified 4-tab toolbar rendered in ribbonSlot; hides during playingJourney/lanternMode)
     │       ├── IyalArcRibbon (Idea 2: canonical 1–133 spine, 13 Iyals, 77 orphans, Same-Paal/Helix/Concordance layers)
     │       ├── AcousticLoom (Idea 1: HiDPI 133×10 prosody canvas + lazy opening-word microscope + ta-IN Listen)
     │       ├── ScholarSimplex (Idea 3: 3.2× zoomed equilateral ternary simplex + MV "(" / SP "?" style markers)
     │       └── EthicsMirror (Idea 4: diverging Tamil/English negation strip + 54 Uvamai diamonds + 12 mirror pairs)
     ├── JourneyOverlay (cinematic reel caption strip when playing ?j= journeys)
     ├── NodeTooltip (steady clickable Athikaram preview card w/ 250ms hover grace & Open Chapter CTA)
     └── KuralDrawer (clickable Seer portals, 3-Urai spread ribbon, initialCompareSignal, Recite Chapter, Journey share/SVG/PNG, Related stars)
```

## Key Entrypoints & Signatures
- `scripts/prepare-universe.mjs:main()` -> emits `universe-index.json`, 133 chapter shards, `search-corpus.json`, `concordance-index.json`, and `prosody-index.json` (with `<=250KB` / `<=40KB` guards).
- `scripts/prepare-universe.mjs:wellElevation(x, z)` -> Gaussian well depth (mirrored in `src/lib/gravity.ts:wellElevation`).
- `scripts/prepare-seo.mjs` -> generates `llms.txt`, `llms-full.txt`, `public/md/*.md`, `robots.txt`, and `sitemap.xml` using `NEXT_PUBLIC_SITE_URL` + `NEXT_PUBLIC_BASE_PATH`.
- `scripts/validate-seo.mjs` -> `postbuild` check verifying 267 pages, unique titles, JSON-LD blocks, 134 Markdown mirrors, and 267 sitemap URLs.
- `src/lib/paths.ts:dataUrl(path): string` -> prepends `NEXT_PUBLIC_BASE_PATH`, with a cached browser fallback reading `<script src*="/_next/">` pathname prefix when the env var is unset.
- `src/lib/gravity.ts` -> `DETACH_THRESHOLD = 0.32`, `wellElevation`, `getDominantVirtue`, `isChapterDetachedWeighted`, `computeGravityTarget` (zero-allocation gravity repositioning), `computeGravityMetrics`, `computeStabilityCurve` (11-point 1D sweep).
- `src/lib/journey.ts` -> `STARTER_JOURNEYS`, `pickStarterJourney`, `encodeJourney`, `decodeJourney`, `buildShareUrl`, `renderJourneySvg`, `downloadTextFile`, `exportSvgAsPng`.
- Pure Atlas adapters (zero React/Three imports):
  - `src/lib/canonical-ribbon.ts` -> `computeOrphanInfo`, `buildIyalSegments`, `buildCrossPaalArcs`, `deriveSamePaalConceptArcs(nodes, 120)` (guarantees all 5 same-Paal `கடல்` bridges), `computeHelixReshuffleArcs`, `buildConcordanceRibbonArcs`, `summarizeRibbonNode`.
  - `src/lib/prosody.ts` -> `PROSODY_BITS`, `decodeProsodyEntry`, `matchesProsodyFilter`, `computeChapterProsodyStats`, `matchingChaptersForProsody`, `prosodyBadges`.
  - `src/lib/scholar-simplex.ts` -> `SIMPLEX_ZOOM = 3.2`, `TIE_MARGIN = 0.015`, `isNearTie`, `projectTernaryPoint` (centroid-preserving affine zoom), `computePaalCentroids`, `filterScholarNodes`.
  - `src/lib/polarity.ts` -> `MIRROR_PAIRS` (12 verified pairs), `computeEthicsSummary`, `matchesEthicsFilter`, `filterEthicsNodes`.
- `src/components/scene/NodesAndLinks.tsx`:
  - Uses `src/lib/gravity.ts:isChapterDetachedWeighted(dependencies, virtueWeights)` (`DETACH_THRESHOLD = 0.32`) and `computeGravityTarget()` for continuous multi-well drift and geodesic re-parenting.
  - Supports Universe `lens` (`"paal" | "spread" | "voice"`) and overrides `focusArcs` with live concordance A/B/intersection rays across all 4 modes.
  - Picking: `hitRef` uses tighter `0.72` radius spheres scaled to `0.62` when dimmed, initializes all 133 matrices + covering `THREE.Sphere(0, 0, 0, 72)` on mount, and refreshes `computeBoundingSphere()` after mode/virtue shifts. A zero-allocation screen-space proximity picker on `gl.domElement` handles hover (desktop, `24px`, emitting `onHoverNode(id | null)` only on ID change) and click/tap fallback (`34px` touch, `<= 10px` drag tolerance, skips when direct R3F `onClick` fired within `80ms`).
  - Links & arcs: `lineMaterial` uses `NormalBlending` with low theme-aware opacity; Universe idle displays only the top 50 strongest bridges. `focusNodeId = hoveredId ?? selectedId` lets hover preview curved quadratic Bézier Paal-to-Paal `focusArcs` (up to 36 arcs, 16 segments each) live even while `KuralDrawer` is open. Non-focused edges dim in `helix`, `gravity`, and `ullurai`.
  - Node appearance: highlight white-lerp capped at `0.14` dark / `0.06` light, tighter Fresnel halo, and slim dual orbital rings (`1.48–1.53` / `1.78–1.82`).
- `src/components/scene/UniverseCanvas.tsx:CameraRig` -> flies to `livePositionsRef[idx]`, cancels on `OrbitControls.onStart`, tracks live drifting nodes, and projects clamped DOM transforms (zero React re-renders per frame) for `focusPinRef` (clickable selected pin), `hoverCardRef` (steady preview card avoiding `TopBar`, `ModeDock`, and open drawer), and up to 6 clickable `neighborPinRefs` with `118px × 34px` collision avoidance.
- `src/components/hud/NodeTooltip.tsx` -> `forwardRef` steady clickable preview card showing Paal pill (`onPaal` AA), `#id`, dismiss button, Tamil/English title, `iyal`, Kural range, top 2 concept chips, and `min-h-[44px]` `Open Chapter` button.
- `src/components/hud/TopBar.tsx:loadCorpus()` -> fetches `/data/search-corpus.json` once via `requestIdleCallback` or focus; falls back to instant chapter-level `Fuse` index on error with Retry button.
- `src/components/hud/KuralDrawer.tsx:chapterCache` -> module `Map<number, ChapterDetail>` (max 133 entries); accepts optional `initialCompareSignal` (opens `All 3 views` when jumped from `ScholarSimplex`) and emits `onChapterMetaLoaded` (`intraLinks`, `kuralWeights`, `seerByKural`, `kurals`).
- `src/components/scene/GravityGrid.tsx` -> continuously warps 36×36 Gaussian mesh toward `virtueWeights` and fires radial shockwave rings whenever a well weight crosses `0.5`.
- `src/components/scene/LanternOrbit.tsx` -> renders 10×10 `intraLinks` chords, rotates active lantern toward `+Z` for mobile portrait legibility, and shows the `4+3` / `5+3` sandhi Venpa cadence beat halo.
- `src/lib/speech.ts:speakTamil(text, callbacks?): SpeechResult` -> prefers `ta-in` then `ta*` voice, `rate: 0.88`.
- `src/lib/speech.ts:startSeerBeatClock(line1, line2, rate, onBeat, onDone): () => void` -> deterministic `4+3`/`5+3` cadence clock when OS voices lack boundary events.
- `src/lib/speech.ts:stopTamilSpeech(): void` / `findTamilVoice(): SpeechSynthesisVoice | null`.

## State & Auth Model
- Auth/DB: None (100% read-only static export, zero cookies/tokens/sessions).
- Global UI state lives in `src/components/UniverseExperience.tsx`: `mode`, `lens`, `theme`, `selectedId`, `highlightKural`, `hoveredId`, `previewNodeId` (`250ms` grace via `hoverLeaveTimerRef` and `pointerInCardRef`), `activeLifeStage`, `virtueWeights: Record<VirtueId, number>`, `focusedVirtue`, `activeMotif`, `activeMood`, `moodHighlightIds`, `trailIds` (max 8), `lanternMode`, `reciting`, `activeSeer`, `chapterMeta`, `playingJourney`, `journeyStops`, `journeyStepIdx`, `journeyPaused`, `searchHighlightIds`, `concordance`, `activeTerms` (max 2), `ribbonOpen` (Atlas open flag), `atlasTab`, `ribbonLayer`, `activeIyalKey`, `ribbonHoveredId`, `prosodyFilter`, `scholarFilter`, `ethicsFilter`, `atlasPaalFilter`, `prosody`, `compareSignal`, `resetSignal`, `reducedMotion`.
- Highlight composition: `combinedHighlightIds` intersects `searchHighlightIds` and active Atlas tab highlights (`ribbonHighlightIds`), passed into `<UniverseCanvas searchHighlightIds={combinedHighlightIds} />`. Bidirectional hover passes `ribbonHoveredId ?? hoveredId` to both `<UniverseCanvas />` and `<AtlasPanel />`.
- URL query contract (`src/lib/journey.ts`): `?chapter=<1..133>` legacy deep link; `?j=<c[:k],...>&m=&t=&l=&q=&v=` journey/filter state; `?atl=1&tab=spine|prosody|scholars|ethics&rl=&pf=&sf=&ef=` Atlas state; legacy `?rib=1&rl=` maps cleanly to `atlasOpen: true, atlasTab: "spine"`.
- Keyboard shortcuts (`UniverseExperience.tsx`): `1–4` switch modes | `/` focus search | `Escape` dismisses in exact order: `TopBar` dropdown -> `previewNodeId` -> `playingJourney` -> `reciting` -> `activeTerms` -> `activeIyalKey` -> active Atlas filter -> `ribbonOpen` (Atlas) -> `lanternMode` -> `KuralDrawer` -> `activeMotif` -> `activeLifeStage`.
- Drawer focus: saves `document.activeElement` on open, focuses Close button, restores trigger focus on close.
