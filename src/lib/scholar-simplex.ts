import type {
  AthikaramNode,
  CommentatorId,
  PaalKey,
  ScholarStyleFilter,
} from "@/types/universe";

export const SIMPLEX_ZOOM = 3.2;
export const TIE_MARGIN = 0.015;

export interface SimplexPoint {
  x: number;
  y: number;
  clamped: boolean;
}

export interface SimplexVertices {
  mv: { x: number; y: number };
  kl: { x: number; y: number };
  sp: { x: number; y: number };
}

export const DEFAULT_SIMPLEX_VERTICES: SimplexVertices = {
  mv: { x: 170, y: 24 },
  kl: { x: 28, y: 266 },
  sp: { x: 312, y: 266 },
};

export function getVoiceMargin(share: Record<CommentatorId, number>): number {
  const vals = [share.mv, share.kl, share.sp].sort((a, b) => b - a);
  return vals[0] - vals[1];
}

export function isNearTie(
  share: Record<CommentatorId, number>,
  margin = TIE_MARGIN
): boolean {
  return getVoiceMargin(share) < margin;
}

/**
 * Exact centroid-preserving affine magnification around (1/3, 1/3, 1/3).
 * Because (zm + zk + zs) stays identically 1, relative directions and
 * collinearity between scholars remain mathematically exact.
 */
export function projectTernaryPoint(
  share: Record<CommentatorId, number>,
  zoom = SIMPLEX_ZOOM,
  vertices: SimplexVertices = DEFAULT_SIMPLEX_VERTICES
): SimplexPoint {
  const rawMv = 1 / 3 + (share.mv - 1 / 3) * zoom;
  const rawKl = 1 / 3 + (share.kl - 1 / 3) * zoom;
  const rawSp = 1 / 3 + (share.sp - 1 / 3) * zoom;
  const clamped = rawMv < 0.02 || rawKl < 0.02 || rawSp < 0.02;

  let m = Math.max(0.02, rawMv);
  let k = Math.max(0.02, rawKl);
  let s = Math.max(0.02, rawSp);
  const sum = m + k + s;
  m /= sum;
  k /= sum;
  s /= sum;

  return {
    x: m * vertices.mv.x + k * vertices.kl.x + s * vertices.sp.x,
    y: m * vertices.mv.y + k * vertices.kl.y + s * vertices.sp.y,
    clamped,
  };
}

export function computePaalCentroids(
  nodes: AthikaramNode[]
): Array<{ paalKey: PaalKey; share: Record<CommentatorId, number>; count: number }> {
  const keys: PaalKey[] = ["aram", "porul", "inbam"];
  return keys.map((paalKey) => {
    const group = nodes.filter((n) => n.paalKey === paalKey);
    const n = Math.max(1, group.length);
    let mv = 0;
    let kl = 0;
    let sp = 0;
    for (const node of group) {
      mv += node.voiceShare?.mv ?? 1 / 3;
      kl += node.voiceShare?.kl ?? 1 / 3;
      sp += node.voiceShare?.sp ?? 1 / 3;
    }
    return {
      paalKey,
      share: { mv: mv / n, kl: kl / n, sp: sp / n },
      count: group.length,
    };
  });
}

export function matchesScholarFilter(
  node: AthikaramNode,
  filter: ScholarStyleFilter,
  paalFilter: PaalKey | "all"
): boolean {
  if (paalFilter !== "all" && node.paalKey !== paalFilter) return false;
  const share = node.voiceShare ?? { mv: 1 / 3, kl: 1 / 3, sp: 1 / 3 };
  const style = node.styleCounts;
  switch (filter) {
    case "all":
      return true;
    case "ties":
      return isNearTie(share);
    case "mvParen":
      return Boolean(style && style.p[0] > 0);
    case "spQuestion":
      return Boolean(style && style.q[2] > 0);
    case "klLead":
      return node.domVoice === "kl";
  }
}

export function filterScholarNodes(
  nodes: AthikaramNode[],
  filter: ScholarStyleFilter,
  paalFilter: PaalKey | "all"
): Set<number> | null {
  if (filter === "all" && paalFilter === "all") return null;
  const set = new Set<number>();
  for (const node of nodes) {
    if (matchesScholarFilter(node, filter, paalFilter)) set.add(node.id);
  }
  return set;
}
