export type ViewMode = "universe" | "helix" | "gravity" | "ullurai";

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
