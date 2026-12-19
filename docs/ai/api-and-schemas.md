# APIs & Schemas

No backend DB or runtime API. Static JSON contracts defined in `src/types/universe.ts`.

## Data Models (`src/types/universe.ts`)
| Entity | Key Fields & Types | Relations | File Path |
| :--- | :--- | :--- | :--- |
| `UniverseIndex` | `meta`, `nodes[133]`, `conceptLinks[190]`, `helixRungs[73]`, `lifeStages[5]`, `gravityWells[4]`, `gravityEdges[174]`, `ulluraiMotifs[5]` | Root static import | `src/data/universe-index.json` |
| `AthikaramNode` | `id: 1..133`, `tamil`, `english`, `paalKey: "aram"\|"porul"\|"inbam"`, `paal`, `iyal`, `kuralStart/End`, `concepts[]`, `lifeStages[]`, `motifs[]`, `dependencies: Record<VirtueId, number>`, `coords: {universe,helix,gravity,ullurai}` | `1:1` `ChapterDetail`, `M:N` `LifeStage`/`UlluraiMotif` | `src/types/universe.ts` |
| `ConceptLink` | `source`, `target`, `concepts[]`, `weight`, `crossPaal` | `source/target -> AthikaramNode.id` | `src/types/universe.ts` |
| `GravityWell` | `id: VirtueId`, `chapterId (8\|40\|30\|79)`, `pos: Vec3`, `depth`, `radius` | Anchors `GravityEdge[]` | `src/types/universe.ts` |
| `GravityEdge` | `source`, `target`, `virtueId`, `weight (0.45..1.0)` | `target -> AthikaramNode.id` | `src/types/universe.ts` |
| `ChapterDetail` | `id`, `tamil`, `english`, `paalKey`, `paal`, `sourcePaal`, `iyal`, `kurals[10]` | Fetched per node | `public/data/kurals/{id}.json` |
| `KuralDetail` | `n: 1..1330`, `l1`, `l2`, `tr`, `en`, `ex`, `u: {mv, kl, sp}` | Child of `ChapterDetail` | `src/types/universe.ts` |
| `SearchEntry` | `c`, `k`, `p`, `at`, `ae`, `l`, `en`, `u` | `1,330` flat entries | `public/data/search-corpus.json` |
| `ThemePalette` | `id`, `isLight`, `canvasBg`, `fogColor`, `paal`, `onPaal`, `paalDim`, water/grid/star tokens | Synced w/ `globals.css` | `src/lib/themes.ts` |
| `MoodPreset` | `id`, `tamil`, `english`, `color`, `bestChapterId`, `bestKural`, `tagline`, `chapterIds[]`, `paalKey` | 6 presets | `src/lib/moods.ts` |

## Runtime Static Fetch Endpoints
| Method | Path | Auth | Output | Consumer |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/data/kurals/{1..133}.json` | None | `ChapterDetail` | `src/components/hud/KuralDrawer.tsx` |
| `GET` | `/data/search-corpus.json` | None | `SearchEntry[]` | `src/components/hud/TopBar.tsx` |

## Corpus Invariants
- Chapters strictly `1..133`; Kurals strictly `1..1330` (10/chapter); 0 empty fields, 0 HTML tags, 0 `{{`/`}}`.
- `u.{mv, kl, sp}` maps from source `{mu_varadarajanar, kalaignar, solomon_pappaiah}` (`scripts/prepare-universe.mjs`).
- Source uses `காமத்துப்பால்`; `prepare-universe.mjs:mapPaalDisplay()` renders it as `இன்பத்துப்பால்` (`paalKey: "inbam"`).
- Kurals `#70`, `#400`, `#1176` have 5 whitespace tokens in `line1` (classical sandhi); render `l1`/`l2` via flex-wrap without mutating text.
