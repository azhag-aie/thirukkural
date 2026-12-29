export type ViewMode = "universe" | "helix" | "gravity" | "ullurai";

export type LensMode = "paal" | "spread" | "voice";

export type RibbonLayer = "cross" | "same" | "orphans" | "helix" | "concordance";

export type AtlasTab = "spine" | "prosody" | "scholars" | "ethics";

export type ProsodyFilter = "all" | "edugai" | "monai" | "dual" | "repeat" | "sandhi53" | "iyaibu";

export type ScholarStyleFilter = "all" | "ties" | "mvParen" | "spQuestion" | "klLead";

export type EthicsFilter = "all" | "negTitle" | "taNeg" | "enNeg" | "simile" | "pairs";

export interface ProsodyIndex {
  v: number;
  /** Indexed 0..1329 (kuralNumber = i + 1): [bitmask, graphemeLen] */
  k: Array<[number, number]>;
}

export interface NodeStyleCounts {
  /** Kurals containing "(" parenthetical glosses for [mv, kl, sp] */
  p: [number, number, number];
  /** Kurals containing "?" rhetorical questions for [mv, kl, sp] */
  q: [number, number, number];
}

export type CommentatorId = "mv" | "kl" | "sp";

export type ThemeId = "cosmic-dark" | "abyss-blue" | "daylight" | "palm-leaf";

export type PaalKey = "aram" | "porul" | "inbam";

export type LifeStageId =
  | "maanavan"
  | "illarathaan"
  | "thalaivan"
  | "saanron"
  | "kaadhalan";

export type VirtueId = "anbudaimai" | "kalvi" | "vaimai" | "natpu";

export type MotifId = "rain" | "ocean" | "lotus" | "farming" | "medicine";

export type Vec3 = [number, number, number];

export interface AthikaramNode {
  id: number;
  tamil: string;
  english: string;
  paalKey: PaalKey;
  paal: string;
  iyal: string;
  kuralStart: number;
  kuralEnd: number;
  concepts: string[];
  lifeStages: LifeStageId[];
  motifs: MotifId[];
  dependencies: Partial<Record<VirtueId, number>>;
  /** Mean 3-grapheme stem pairwise Jaccard wording spread across mv/kl/sp (0..1) */
  spread?: number;
  /** Scholar with the longest average commentary in this chapter */
  domVoice?: CommentatorId;
  voiceShare?: Record<CommentatorId, number>;
  /** Rhetorical style counts across 10 Kurals: "(" gloss & "?" question */
  styleCounts?: NodeStyleCounts;
  /** [taNegCount, enNegCount, simileCount, isNegTitleFlag(0|1)] */
  polarity?: [number, number, number, 0 | 1];
  /** Kural numbers matching word-bounded Uvamai simile markers */
  simileKurals?: number[];
  coords: {
    universe: Vec3;
    helix: Vec3;
    gravity: Vec3;
    ullurai: Vec3;
  };
}

export interface ConceptLink {
  source: number;
  target: number;
  concepts: string[];
  weight: number;
  crossPaal: boolean;
}

export interface LifeStage {
  id: LifeStageId;
  tamil: string;
  english: string;
  subtitle: string;
  color: string;
  cameraY: number;
  chapters: number[];
}

export interface GravityWell {
  id: VirtueId;
  chapterId: number;
  tamil: string;
  english: string;
  color: string;
  pos: Vec3;
  depth: number;
  radius: number;
}

export interface GravityEdge {
  source: number;
  target: number;
  virtueId: VirtueId;
  weight: number;
}

export interface UlluraiMotif {
  id: MotifId;
  tamil: string;
  english: string;
  color: string;
  pos: Vec3;
  chapterIds: number[];
  kuralNumbers: number[];
}

export interface UniverseIndex {
  meta: {
    totalAthikarams: number;
    totalKurals: number;
    galaxyCenters: Record<PaalKey, Vec3>;
    concepts: string[];
  };
  nodes: AthikaramNode[];
  conceptLinks: ConceptLink[];
  helixRungs: [number, number][];
  lifeStages: LifeStage[];
  gravityWells: GravityWell[];
  gravityEdges: GravityEdge[];
  ulluraiMotifs: UlluraiMotif[];
}

export interface KuralDetail {
  n: number;
  l1: string;
  l2: string;
  tr: string;
  en: string;
  ex: string;
  u: {
    mv: string;
    kl: string;
    sp: string;
  };
  /** 3-grapheme stem pairwise wording spread across mv/kl/sp (0..1) */
  spread?: number;
  /** [line1Tokens, line2Tokens] (e.g. [4,3] or [5,3] sandhi) */
  seer?: [number, number];
}

export interface ChapterDetail {
  id: number;
  tamil: string;
  english: string;
  paalKey: PaalKey;
  paal: string;
  sourcePaal: string;
  iyal: string;
  kurals: KuralDetail[];
  /** Intra-chapter similarity pairs [i, j, sharedCount] where 0 <= i < j < 10 */
  intraLinks?: Array<[number, number, number]>;
}

export interface SearchEntry {
  c: number;
  k: number;
  p: PaalKey;
  at: string;
  ae: string;
  l: string;
  en: string;
  u: string;
}

export type ConcordanceBasis = "exact" | "stem" | "concept";

export interface ConcordanceTermEntry {
  /** Deduplicated sorted Kural numbers (1..1330); chapterId = Math.ceil(k / 10) */
  k: number[];
  /** Matching basis displayed transparently in the UI */
  b: ConcordanceBasis;
  /** Optional canonical concept key from CONCEPTS */
  c?: string;
}

export interface ConcordanceIndex {
  version: number;
  terms: Record<string, ConcordanceTermEntry>;
  aliases: Record<string, string>;
}

export interface ConcordanceArc {
  source: number;
  target: number;
  kind: "primary" | "secondary" | "both";
}

export interface ConcordanceTermMeta {
  key: string;
  kuralCount: number;
  chapterCount: number;
  basis: ConcordanceBasis;
}

export interface JourneyStop {
  c: number;
  k?: number;
}

export interface JourneyState {
  stops: JourneyStop[];
  mode: ViewMode;
  theme: ThemeId;
  lens: LensMode;
  terms: string[];
  virtueWeights: Record<VirtueId, number>;
  ribbonOpen?: boolean;
  ribbonLayer?: RibbonLayer;
  atlasOpen?: boolean;
  atlasTab?: AtlasTab;
  prosodyFilter?: ProsodyFilter;
  scholarFilter?: ScholarStyleFilter;
  ethicsFilter?: EthicsFilter;
}
