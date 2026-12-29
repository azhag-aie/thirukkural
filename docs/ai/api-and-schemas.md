# APIs & Schemas

No backend DB or runtime API. Static JSON contracts defined in `src/types/universe.ts`.

## Data Models (`src/types/universe.ts`)
| Entity | Key Fields & Types | Relations | File Path |
| :--- | :--- | :--- | :--- |
| `UniverseIndex` | `meta`, `nodes[133]`, `conceptLinks[190]`, `helixRungs[73]`, `lifeStages[5]`, `gravityWells[4]`, `gravityEdges[174]`, `ulluraiMotifs[5]` | Root static import | `src/data/universe-index.json` |
| `AthikaramNode` | `id: 1..133`, `tamil`, `english`, `paalKey: "aram"\|"porul"\|"inbam"`, `paal`, `iyal`, `kuralStart/End`, `concepts[]`, `lifeStages[]`, `motifs[]`, `dependencies: Record<VirtueId, number>`, `spread?`, `domVoice?`, `voiceShare?`, `coords: {universe,helix,gravity,ullurai}` | `1:1` `ChapterDetail`, `M:N` `LifeStage`/`UlluraiMotif` | `src/types/universe.ts` |
| `ConceptLink` | `source`, `target`, `concepts[]`, `weight`, `crossPaal` | `source/target -> AthikaramNode.id` | `src/types/universe.ts` |
| `GravityWell` | `id: VirtueId`, `chapterId (8\|40\|30\|79)`, `pos: Vec3`, `depth`, `radius` | Anchors `GravityEdge[]` | `src/types/universe.ts` |
| `GravityEdge` | `source`, `target`, `virtueId`, `weight (0.18..1.0)` | `target -> AthikaramNode.id` (top-3 soft affinities in `node.dependencies`) | `src/types/universe.ts` |
| `ChapterDetail` | `id`, `tamil`, `english`, `paalKey`, `paal`, `sourcePaal`, `iyal`, `kurals[10]`, `intraLinks?` | Fetched per node | `public/data/kurals/{id}.json` |
| `KuralDetail` | `n: 1..1330`, `l1`, `l2`, `tr`, `en`, `ex`, `u: {mv, kl, sp}`, `spread?`, `seer?: [number, number]` | Child of `ChapterDetail` | `src/types/universe.ts` |
| `JourneyState` | `stops[{c, k?}]` (max 12), `mode`, `theme`, `lens`, `terms[]`, `virtueWeights` | `?j=&m=&t=&l=&q=&v=` URL contract | `src/lib/journey.ts` |
| `SearchEntry` | `c`, `k`, `p`, `at`, `ae`, `l`, `en`, `u` | `1,330` flat entries | `public/data/search-corpus.json` |
| `ConcordanceIndex` | `version`, `terms[term -> {k[], b, c?}]`, `aliases[tok -> term]` | `969` terms, `724` aliases; `chapterId = Math.ceil(k/10)` | `public/data/concordance-index.json` |
| `ThemePalette` | `id`, `isLight`, `canvasBg`, `fogColor`, `paal`, `onPaal`, `paalDim`, water/grid/star/link tokens | Synced w/ `globals.css` | `src/lib/themes.ts` |
| `MoodPreset` | `id`, `tamil`, `english`, `color`, `bestChapterId`, `bestKural`, `tagline`, `chapterIds[]`, `paalKey` | 6 presets | `src/lib/moods.ts` |
| `ConnectedChapter` | `id`, `tamil`, `english`, `paalKey`, `sharedConcepts[]` | Shared by `KuralDrawer` & `UniverseCanvas` neighbor pins (max 6) | `src/components/hud/KuralDrawer.tsx` |

## Runtime Static Fetch Endpoints & Generated Routes
All runtime fetches route through `src/lib/paths.ts:dataUrl()`.

| Method | Path | Auth | Output | Consumer |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/data/kurals/{1..133}.json` | None | `ChapterDetail` | `src/components/hud/KuralDrawer.tsx` |
| `GET` | `/data/search-corpus.json` | None | `SearchEntry[]` | `src/components/hud/TopBar.tsx` |
| `GET` | `/logo.svg`, `/og-image.svg` | None | Static brand & OG SVGs | `TopBar.tsx`, `UniverseClientLoader.tsx`, `layout.tsx` |
| `GET` | `/en/chapter/{1..133}/`, `/ta/chapter/{1..133}/` | None | 266 SSG HTML chapter pages | Crawlers & direct links (`ChapterPageView.tsx`) |
| `GET` | `/?chapter={1..133}` | None | Opens 3D app focused on chapter | Links from SSG chapter pages |
| `GET` | `/md/index.md`, `/md/chapter-{1..133}.md` | None | Plain Markdown mirrors (134 files) | LLM/text clients (`prepare-seo.mjs`) |
| `GET` | `/llms.txt`, `/llms-full.txt`, `/robots.txt`, `/sitemap.xml` | None | Discovery & crawl manifests (267 URLs) | Search engines & LLM crawlers |

## Internal Helper Exports
- `src/lib/paths.ts`: `BASE_PATH`, `dataUrl(path)` (runtime fallback parses `<script src*="/_next/">` prefix if `NEXT_PUBLIC_BASE_PATH` is empty).
- `src/lib/site.ts`: `SITE_URL`, `SITE_NAME_EN`, `SITE_NAME_TA`, `absUrl(path)` (used by `layout.tsx`, SSG metadata, and JSON-LD).
- `src/lib/chapters.ts`: SSG chapter data loader backing `src/app/{en,ta}/chapter/[id]/page.tsx`.

## Corpus Invariants
- Chapters strictly `1..133`; Kurals strictly `1..1330` (10/chapter); 0 empty fields, 0 HTML tags, 0 `{{`/`}}`.
- All `190` generated `conceptLinks` are currently `crossPaal: true` (`prepare-universe.mjs` sorts cross-Paal first and slices to 190); Universe idle renders the top 50 strongest bridges, while hover/select renders all connections of the focused node as curved Bézier arcs (up to 36).
- `u.{mv, kl, sp}` maps from source `{mu_varadarajanar, kalaignar, solomon_pappaiah}` (`scripts/prepare-universe.mjs`).
- Source uses `காமத்துப்பால்`; `prepare-universe.mjs:mapPaalDisplay()` renders it as `இன்பத்துப்பால்` (`paalKey: "inbam"`).
- Kurals `#70`, `#400`, `#1176` have 5 whitespace tokens in `line1` (classical sandhi); render `l1`/`l2` via flex-wrap without mutating text.
