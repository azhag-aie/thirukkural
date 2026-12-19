# Architecture & Flow

## Data & Runtime Flow
```text
src/data/thirukkural_athikaram_wise.json (133 chapters, 1,330 kurals)
  -> scripts/prepare-universe.mjs (predev/prebuild, Mulberry32 seed=1330133)
     ├── src/data/universe-index.json (93.9KB, bundled static import)
     ├── public/data/kurals/1..133.json (lazy fetch on drawer open, Map-cached)
     └── public/data/search-corpus.json (1.86MB, lazy fetch on idle/focus)

src/app/page.tsx (ssr:false)
  -> UniverseExperience (central React state; zero backend/auth)
     ├── UniverseCanvas (persistent <Canvas>, livePositionsRef Float32Array[399])
     │   ├── NodesAndLinks (writes livePositionsRef; InstancedMesh core/halo/hit + LineSegments + beacon + trail)
     │   ├── UniverseBackdrop (GLSL starfield + 3 spiral dust clouds)
     │   ├── GravityGrid (36x36 Gaussian-warped wireframe + 4 virtue rings)
     │   ├── UlluraiMirror (GLSL ripple water + 5 totems + 220 GLSL particles)
     │   ├── LanternOrbit (10 orbiting octahedrons + Fresnel glow + spokes -> projected button refs)
     │   └── CameraRig (reads livePositionsRef; arc lerp; drawer-safe right/up offset; projects focusPinRef)
     ├── TopBar (dual-tier Fuse.js search + theme menu + camera reset)
     ├── MoodBar (6 mood chips -> highlight + fly to best chapter/kural)
     ├── ModeDock (4 modes + contextual helix/gravity/ullurai strip)
     ├── NodeTooltip (desktop hover transform overlay)
     └── KuralDrawer (4+3 Seer lines, 3 Urai / All 3 views, ta-IN Speech, Retry, Related stars)
```

## Key Entrypoints & Signatures
- `scripts/prepare-universe.mjs:main()` -> emits index, 133 chapter shards, search corpus.
- `scripts/prepare-universe.mjs:wellElevation(x, z)` -> Gaussian well depth (mirrored in `GravityGrid.tsx`).
- `src/components/scene/NodesAndLinks.tsx:isChapterDetached(dependencies, disabledVirtues): boolean` -> `true` when remaining active weight ratio `< 0.48`.
- `src/components/scene/UniverseCanvas.tsx:CameraRig` -> flies to `livePositionsRef[idx]`, cancels on `OrbitControls.onStart`, tracks live drifting node, projects `focusPinRef`.
- `src/components/hud/TopBar.tsx:loadCorpus()` -> fetches `/data/search-corpus.json` once via `requestIdleCallback` or focus; falls back to instant chapter-level `Fuse` index on error with Retry button.
- `src/components/hud/KuralDrawer.tsx:chapterCache` -> module `Map<number, ChapterDetail>` (max 133 entries).
- `src/lib/speech.ts:speakTamil(text, callbacks?): SpeechResult` -> prefers `ta-in` then `ta*` voice, `rate: 0.88`.
- `src/lib/speech.ts:stopTamilSpeech(): void` / `findTamilVoice(): SpeechSynthesisVoice | null`.

## State & Auth Model
- Auth/DB: None (100% read-only static export, zero cookies/tokens/sessions).
- Global UI state lives in `src/components/UniverseExperience.tsx`: `mode`, `theme`, `selectedId`, `highlightKural`, `hoverPayload`, `activeLifeStage`, `disabledVirtues: Set<VirtueId>`, `activeMotif`, `activeMood`, `moodHighlightIds`, `trailIds` (max 8), `lanternMode`, `searchHighlightIds`, `resetSignal`, `reducedMotion`.
- Keyboard shortcuts (`UniverseExperience.tsx`): `1–4` switch modes | `/` focus search | `Escape` exits `TopBar` dropdown -> `lanternMode` -> drawer -> motif -> life stage.
- Drawer focus: saves `document.activeElement` on open, focuses Close button, restores trigger focus on close.
