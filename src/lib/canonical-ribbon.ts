import type {
  AthikaramNode,
  ConceptLink,
  ConcordanceArc,
  LifeStage,
  PaalKey,
  RibbonLayer,
} from "@/types/universe";

export interface IyalSegment {
  key: string;
  paalKey: PaalKey;
  paalLabel: string;
  sourcePaalLabel: string;
  iyal: string;
  start: number;
  end: number;
  count: number;
  isHinge: boolean;
  orphanCount: number;
  chapterIds: number[];
}

export interface RibbonArc {
  source: number;
  target: number;
  label: string;
  kind: "cross" | "same" | "helix" | "concordance";
  distance: number;
  isKadal?: boolean;
  concordanceKind?: ConcordanceArc["kind"];
}

export interface OrphanInfo {
  degreeById: Map<number, number>;
  orphanIds: Set<number>;
  orphanCountByPaal: Record<PaalKey, number>;
}

export interface HelixReshuffleResult {
  arcs: RibbonArc[];
  helixRankById: Map<number, number>;
  maxShift: { id: number; delta: number };
}

export function computeOrphanInfo(
  nodes: AthikaramNode[],
  conceptLinks: ConceptLink[]
): OrphanInfo {
  const degreeById = new Map<number, number>();
  for (const link of conceptLinks) {
    degreeById.set(link.source, (degreeById.get(link.source) ?? 0) + 1);
    degreeById.set(link.target, (degreeById.get(link.target) ?? 0) + 1);
  }

  const orphanIds = new Set<number>();
  const orphanCountByPaal: Record<PaalKey, number> = {
    aram: 0,
    porul: 0,
    inbam: 0,
  };

  for (const node of nodes) {
    if (!degreeById.has(node.id)) {
      orphanIds.add(node.id);
      orphanCountByPaal[node.paalKey] += 1;
    }
  }

  return { degreeById, orphanIds, orphanCountByPaal };
}

export function buildIyalSegments(
  nodes: AthikaramNode[],
  orphanIds: Set<number>
): IyalSegment[] {
  const sorted = [...nodes].sort((a, b) => a.id - b.id);
  const segments: IyalSegment[] = [];

  for (const node of sorted) {
    const prev = segments[segments.length - 1];
    const sourcePaalLabel =
      node.paalKey === "inbam" ? "காமத்துப்பால்" : node.paal;
    const isOrphan = orphanIds.has(node.id) ? 1 : 0;

    if (prev && prev.paalKey === node.paalKey && prev.iyal === node.iyal) {
      prev.end = node.id;
      prev.count += 1;
      prev.orphanCount += isOrphan;
      prev.chapterIds.push(node.id);
      prev.isHinge = prev.count === 1;
    } else {
      segments.push({
        key: `${node.paalKey}-${node.iyal}`,
        paalKey: node.paalKey,
        paalLabel: node.paal,
        sourcePaalLabel,
        iyal: node.iyal,
        start: node.id,
        end: node.id,
        count: 1,
        isHinge: true,
        orphanCount: isOrphan,
        chapterIds: [node.id],
      });
    }
  }

  return segments;
}

export function buildCrossPaalArcs(conceptLinks: ConceptLink[]): RibbonArc[] {
  return [...conceptLinks]
    .sort(
      (a, b) =>
        b.weight - a.weight ||
        Math.abs(b.target - b.source) - Math.abs(a.target - a.source)
    )
    .map((link) => ({
      source: link.source,
      target: link.target,
      label: link.concepts.join(" · "),
      kind: "cross" as const,
      distance: Math.abs(link.target - link.source),
    }));
}

export function deriveSamePaalConceptArcs(
  nodes: AthikaramNode[],
  maxArcs = 120
): RibbonArc[] {
  const sorted = [...nodes].sort((a, b) => a.id - b.id);
  const kadalCandidates: Array<{ arc: RibbonArc; score: number }> = [];
  const otherCandidates: Array<{ arc: RibbonArc; score: number }> = [];

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    if (a.concepts.length === 0) continue;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      if (a.paalKey !== b.paalKey || b.concepts.length === 0) continue;
      const shared = a.concepts.filter((c) => b.concepts.includes(c));
      if (shared.length === 0) continue;

      const hasKadal = shared.includes("கடல்");
      if (!hasKadal && shared.length < 2) continue;

      const distance = b.id - a.id;
      const arc: RibbonArc = {
        source: a.id,
        target: b.id,
        label: shared.join(" · "),
        kind: "same",
        distance,
        isKadal: hasKadal,
      };
      const score = shared.length * 100 + distance;
      if (hasKadal) kadalCandidates.push({ arc, score });
      else otherCandidates.push({ arc, score });
    }
  }

  kadalCandidates.sort((a, b) => b.score - a.score);
  otherCandidates.sort((a, b) => b.score - a.score);

  const selected: RibbonArc[] = [];
  const seenKeys = new Set<string>();
  const perNodeCount = new Map<number, number>();

  const pushArc = (arc: RibbonArc) => {
    const key = `${arc.source}-${arc.target}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    selected.push(arc);
    perNodeCount.set(arc.source, (perNodeCount.get(arc.source) ?? 0) + 1);
    perNodeCount.set(arc.target, (perNodeCount.get(arc.target) ?? 0) + 1);
  };

  // Guarantee same-Paal "கடல்" bridges dropped by conceptLinks truncation stay visible
  for (const cand of kadalCandidates) {
    if (selected.length >= maxArcs) break;
    pushArc(cand.arc);
  }

  // Cap per-chapter fan-out so SVG remains legible across 133 canonical ticks
  for (const cand of otherCandidates) {
    if (selected.length >= maxArcs) break;
    const sCount = perNodeCount.get(cand.arc.source) ?? 0;
    const tCount = perNodeCount.get(cand.arc.target) ?? 0;
    if (sCount >= 2 || tCount >= 2) continue;
    pushArc(cand.arc);
  }

  // Fill any remaining slots with highest-weight pairs under relaxed cap (<=3)
  if (selected.length < maxArcs) {
    for (const cand of otherCandidates) {
      if (selected.length >= maxArcs) break;
      const key = `${cand.arc.source}-${cand.arc.target}`;
      if (seenKeys.has(key)) continue;
      const sCount = perNodeCount.get(cand.arc.source) ?? 0;
      const tCount = perNodeCount.get(cand.arc.target) ?? 0;
      if (sCount >= 3 || tCount >= 3) continue;
      pushArc(cand.arc);
    }
  }

  return selected;
}

export function computeHelixReshuffleArcs(
  nodes: AthikaramNode[],
  lifeStages: LifeStage[]
): HelixReshuffleResult {
  const helixRankById = new Map<number, number>();
  let rank = 0;

  for (const stage of lifeStages) {
    for (const cid of stage.chapters) {
      if (!helixRankById.has(cid)) {
        helixRankById.set(cid, rank);
        rank += 1;
      }
    }
  }

  const arcs: RibbonArc[] = [];
  let maxShift = { id: 1, delta: 0 };

  const sorted = [...nodes].sort((a, b) => a.id - b.id);
  for (const node of sorted) {
    const hRank = helixRankById.get(node.id);
    if (hRank == null) continue;
    const canonRank = node.id - 1;
    const delta = hRank - canonRank;
    if (Math.abs(delta) > Math.abs(maxShift.delta)) {
      maxShift = { id: node.id, delta };
    }
    if (Math.abs(delta) < 1) continue;
    arcs.push({
      source: node.id,
      target: hRank + 1,
      label: `${delta > 0 ? "+" : ""}${delta}`,
      kind: "helix",
      distance: Math.abs(delta),
    });
  }

  return { arcs, helixRankById, maxShift };
}

export function buildConcordanceRibbonArcs(
  concordanceArcs: ConcordanceArc[]
): RibbonArc[] {
  return concordanceArcs.map((ca) => ({
    source: ca.source,
    target: ca.target,
    label: ca.kind === "both" ? "Shared A∩B" : ca.kind === "secondary" ? "Term B" : "Term A",
    kind: "concordance",
    distance: Math.abs(ca.target - ca.source),
    concordanceKind: ca.kind,
  }));
}

export function summarizeRibbonNode(
  node: AthikaramNode,
  degreeById: Map<number, number>,
  helixRankById: Map<number, number>,
  activeLayer: RibbonLayer
): string {
  const degree = degreeById.get(node.id) ?? 0;
  const linkStatus = degree === 0 ? "orphan (0 cross-Paal links)" : `${degree} cross-Paal links`;
  const hRank = helixRankById.get(node.id);
  const shift = hRank != null ? hRank - (node.id - 1) : 0;
  const shiftNote =
    activeLayer === "helix" && shift !== 0
      ? ` · Helix ${shift > 0 ? "+" : ""}${shift}`
      : "";
  const hingeNote = node.id === 38 || node.id === 76 ? " · 1-chapter hinge" : "";
  return `#${node.id} ${node.tamil} · ${node.iyal} · ${linkStatus}${shiftNote}${hingeNote}`;
}
