# APIs & Schemas

No backend DB or runtime API. Static JSON contracts defined in `src/types/universe.ts`.

## Data Models (`src/types/universe.ts`)
| Entity | Key Fields & Types | Relations | File Path |
| :--- | :--- | :--- | :--- |
| `UniverseIndex` | `meta`, `nodes[133]`, `conceptLinks[190]`, `helixRungs[73]`, `lifeStages[5]`, `gravityWells[4]`, `gravityEdges[292]`, `ulluraiMotifs[5]` | Root static import (`123.8KB`) | `src/data/universe-index.json` |
| `AthikaramNode` | `id: 1..133`, `tamil`, `english`, `paalKey: "aram"\|"porul"\|"inbam"`, `paal`, `iyal`, `kuralStart/End`, `concepts[]`, `lifeStages[]`, `motifs[]`, `dependencies: Record<VirtueId, number>`, `spread?`, `domVoice?`, `voiceShare?`, `styleCounts?`, `polarity?`, `simileKurals?`, `coords: {universe,helix,gravity,ullurai}` | `1:1` `ChapterDetail`, `M:N` `LifeStage`/`UlluraiMotif` | `src/types/universe.ts` |
| `NodeStyleCounts` | `p: [mv, kl, sp]` (`"("` gloss Kurals), `q: [mv, kl, sp]` (`"?"` question Kurals) | Child of `AthikaramNode` | `src/types/universe.ts` |
| `ProsodyIndex` | `v: 1`, `k: Array<[bitmask, graphemeLen]>` (`1,330` items; `kuralNumber = i + 1`) | `9.3KB` lazy shard | `public/data/prosody-index.json` |
| `RibbonLayer` | `"cross" \| "same" \| "orphans" \| "helix" \| "concordance"` | `IyalArcRibbon` active overlay | `src/types/universe.ts` |
| `AtlasTab` | `"spine" \| "prosody" \| "scholars" \| "ethics"` | `AtlasPanel` active tab | `src/types/universe.ts` |
| `ProsodyFilter` | `"all" \| "edugai" \| "monai" \| "dual" \| "repeat" \| "sandhi53" \| "iyaibu"` | `AcousticLoom` filter | `src/types/universe.ts` |
| `ScholarStyleFilter` | `"all" \| "ties" \| "mvParen" \| "spQuestion" \| "klLead"` | `ScholarSimplex` filter | `src/types/universe.ts` |
| `EthicsFilter` | `"all" \| "negTitle" \| "taNeg" \| "enNeg" \| "simile" \| "pairs"` | `EthicsMirror` filter | `src/types/universe.ts` |
| `ConceptLink` | `source`, `target`, `concepts[]`, `weight`, `crossPaal` | `source/target -> AthikaramNode.id` | `src/types/universe.ts` |
| `GravityWell` | `id: VirtueId`, `chapterId (8\|40\|30\|79)`, `pos: Vec3`, `depth`, `radius` | Anchors `GravityEdge[]` | `src/types/universe.ts` |
| `GravityEdge` | `source`, `target`, `virtueId`, `weight (0.18..1.0)` | `target -> AthikaramNode.id` (top-3 soft affinities in `node.dependencies`, `multiDep=120/129`) | `src/types/universe.ts` |
| `ChapterDetail` | `id`, `tamil`, `english`, `paalKey`, `paal`, `sourcePaal`, `iyal`, `kurals[10]`, `intraLinks?` | Fetched per node | `public/data/kurals/{id}.json` |
| `KuralDetail` | `n: 1..1330`, `l1`, `l2`, `tr`, `en`, `ex`, `u: {mv, kl, sp}`, `spread?`, `seer?: [number, number]` | Child of `ChapterDetail` | `src/types/universe.ts` |
| `JourneyStop` | `c: 1..133`, `k?: 1..1330` | Element of `JourneyState.stops` | `src/types/universe.ts` |
| `JourneyState` | `stops[]` (max 12), `mode`, `theme`, `lens`, `terms[]`, `virtueWeights`, `ribbonOpen?`, `ribbonLayer?`, `atlasOpen?`, `atlasTab?`, `prosodyFilter?`, `scholarFilter?`, `ethicsFilter?` | `?j=&m=&t=&l=&q=&v=&atl=&tab=&rl=&pf=&sf=&ef=` (legacy `?rib=1&rl=` supported) | `src/lib/journey.ts` |
| `ConcordanceArc` / `ConcordanceTermMeta` | `{source, target, kind}` / `{key, kuralCount, chapterCount, basis}` | Live rays + drawer chips | `src/types/universe.ts` |
| `SearchEntry` | `c`, `k`, `p`, `at`, `ae`, `l`, `en`, `u` | `1,330` flat entries (`1,811.7KB`) | `public/data/search-corpus.json` |
| `ConcordanceIndex` | `version`, `terms[term -> {k[], b, c?}]`, `aliases[tok -> term]` | `969` terms, `724` aliases (`90.3KB`); `chapterId = Math.ceil(k/10)` | `public/data/concordance-index.json` |
| `ThemePalette` | `id`, `isLight`, `canvasBg`, `fogColor`, `paal`, `onPaal`, `paalDim`, water/grid/star/link tokens | Synced w/ `globals.css` | `src/lib/themes.ts` |
| `MoodPreset` | `id`, `tamil`, `english`, `color`, `bestChapterId`, `bestKural`, `tagline`, `chapterIds[]`, `paalKey` | 6 presets | `src/lib/moods.ts` |
| `ConnectedChapter` | `id`, `tamil`, `english`, `paalKey`, `sharedConcepts[]` | Shared by `KuralDrawer` & `UniverseCanvas` neighbor pins (max 6) | `src/components/hud/KuralDrawer.tsx` |

## Runtime Static Fetch Endpoints & Generated Routes
All runtime fetches route through `src/lib/paths.ts:dataUrl()`.

| Method | Path | Auth | Output | Consumer |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/data/kurals/{1..133}.json` | None | `ChapterDetail` | `KuralDrawer.tsx`, `JourneyOverlay.tsx`, `AcousticLoom.tsx` |
| `GET` | `/data/concordance-index.json` | None | `ConcordanceIndex` (`90.3KB`) | `src/components/UniverseExperience.tsx` |
| `GET` | `/data/prosody-index.json` | None | `ProsodyIndex` (`9.3KB`) | `src/components/UniverseExperience.tsx` -> `AcousticLoom.tsx` |
| `GET` | `/data/search-corpus.json` | None | `SearchEntry[]` (`1,811.7KB`) | `src/components/hud/TopBar.tsx` |
| `GET` | `/logo.svg`, `/og-image.svg` | None | Static brand & OG SVGs | `TopBar.tsx`, `UniverseClientLoader.tsx`, `layout.tsx` |
| `GET` | `/en/chapter/{1..133}/`, `/ta/chapter/{1..133}/` | None | 266 SSG HTML chapter pages | Crawlers & direct links (`ChapterPageView.tsx`) |
| `GET` | `/?chapter={1..133}` / `/?j=...` | None | Opens chapter or replays journey reel | Links from SSG pages & shared URLs |
| `GET` | `/?atl=1&tab=spine\|prosody\|scholars\|ethics` | None | Opens Atlas tab (`pf=`, `sf=`, `ef=`, `rl=`; legacy `?rib=1&rl=`) | Shareable Atlas deep links |
| `GET` | `/md/index.md`, `/md/chapter-{1..133}.md` | None | Plain Markdown mirrors (134 files) | LLM/text clients (`prepare-seo.mjs`) |
| `GET` | `/llms.txt`, `/llms-full.txt`, `/robots.txt`, `/sitemap.xml` | None | Discovery & crawl manifests (267 URLs) | Search engines & LLM crawlers |

## Prosody Bitmask (`public/data/prosody-index.json`)
| Bit | Constant (`src/lib/prosody.ts`) | Meaning |
| :--- | :--- | :--- |
| `1` | `EDUGAI_BASE` | 2nd grapheme base consonant matches between `line1[0]` and `line2[0]` |
| `2` | `EDUGAI_EXACT` | Exact 2nd grapheme matches |
| `4` | `MONAI_BASE` | 1st grapheme base consonant matches |
| `8` | `MONAI_EXACT` | Exact 1st grapheme matches |
| `16` | `REPEAT` | `line1[0] === line2[0]` verbatim opening-word echo |
| `32` | `SANDHI53` | Couplet deviates from `4+3` token count (`#70`, `#400`, `#1176`) |
| `64` | `IYAIBU` | Final grapheme of `line1` equals final grapheme of `line2` |

## Internal Helper Exports
- `src/lib/paths.ts`: `BASE_PATH`, `dataUrl(path)` (runtime fallback parses `<script src*="/_next/">` prefix if `NEXT_PUBLIC_BASE_PATH` is empty).
- `src/lib/site.ts`: `SITE_URL`, `SITE_NAME_EN`, `SITE_NAME_TA`, `absUrl(path)` (used by `layout.tsx`, SSG metadata, and JSON-LD).
- `src/lib/chapters.ts`: SSG chapter data loader backing `src/app/{en,ta}/chapter/[id]/page.tsx`.
- `src/lib/gravity.ts`: `DETACH_THRESHOLD`, `wellElevation`, `getDominantVirtue`, `isChapterDetachedWeighted`, `computeGravityTarget`, `computeGravityMetrics`, `computeStabilityCurve`.
- `src/lib/journey.ts`: `STARTER_JOURNEYS`, `pickStarterJourney`, `encodeJourney`, `decodeJourney`, `buildShareUrl`, `renderJourneySvg`, `downloadTextFile`, `exportSvgAsPng`.
- `src/lib/canonical-ribbon.ts`: `computeOrphanInfo`, `buildIyalSegments`, `buildCrossPaalArcs`, `deriveSamePaalConceptArcs`, `computeHelixReshuffleArcs`, `buildConcordanceRibbonArcs`, `summarizeRibbonNode`.
- `src/lib/prosody.ts`: `PROSODY_BITS`, `decodeProsodyEntry`, `matchesProsodyFilter`, `computeChapterProsodyStats`, `matchingChaptersForProsody`, `prosodyBadges`.
- `src/lib/scholar-simplex.ts`: `SIMPLEX_ZOOM`, `TIE_MARGIN`, `isNearTie`, `projectTernaryPoint`, `computePaalCentroids`, `matchesScholarFilter`, `filterScholarNodes`.
- `src/lib/polarity.ts`: `MIRROR_PAIRS`, `MIRROR_PAIR_IDS`, `computeEthicsSummary`, `matchesEthicsFilter`, `filterEthicsNodes`.

## Corpus Invariants
- Chapters strictly `1..133`; Kurals strictly `1..1330` (10/chapter); 0 empty fields, 0 HTML tags, 0 `{{`/`}}`.
- All `190` generated `conceptLinks` are `crossPaal: true` (`prepare-universe.mjs` sorts cross-Paal first and slices to 190), leaving **`77` zero-degree chapters** (`aram: 19, porul: 41, inbam: 17`) and `0` `conceptLinks` for `"கடல்"`. `IyalArcRibbon` exposes those orphans and recovers all `5` same-Paal `"கடல்"` bridges within a `120`-arc same-Paal cap.
- `13` canonical Iyals include two lone 1-chapter hinges (`#38 ஊழியல்`, `#76 கூழியல்`). `LIFE_STAGES` reorders canonical sequence with max displacement `+53` at `#25`.
- `prosody-index.json` verified counts: `eb=786`, `ee=659`, `mb=112`, `me=62`, `rep=8`, `s53=3` (`#70`, `#400`, `#1176`), `iy=95` (`0` missing 2nd graphemes). Chapters `#1`, `#93`, `#120` = `10/10` Edugai; `#119` = `2/10`. Grapheme-base matching approximates classical *Yappilakkanam*.
- Scholar composition (`voiceShare` / `styleCounts`): `mv` wins `0/25` chapters in `inbam` (`sp` wins `18/25`); `46` chapters are near ties (`<1.5%` margin); `(` glosses `mv: 154 / 71ch`, `kl: 4 / 4ch`, `sp: 24 / 22ch`; `?` questions `mv: 54 / 27ch`, `kl: 86 / 58ch`, `sp: 107 / 69ch`.
- Ethics polarity & similes (`polarity` / `simileKurals`): `23` `-ாமை`/`-ன்மை` title chapters; Tamil negation-stem scan matches `186` Kurals vs English translation proxy `463` (`100` overlap, `86` Tamil-only, `363` English-only); word-bounded `SIMILE_SAFE_RE` matches `54` *Uvamai* Kurals (bare `மான` excluded to avoid `மானம்`); `12` curated `MIRROR_PAIRS`.
- `u.{mv, kl, sp}` maps from source `{mu_varadarajanar, kalaignar, solomon_pappaiah}` (`scripts/prepare-universe.mjs`).
- Source uses `காமத்துப்பால்`; `prepare-universe.mjs:mapPaalDisplay()` renders it as `இன்பத்துப்பால்` (`paalKey: "inbam"`).
- Kurals `#70`, `#400`, `#1176` have 5 whitespace tokens in `line1` (classical sandhi); render `l1`/`l2` via flex-wrap without mutating text.
