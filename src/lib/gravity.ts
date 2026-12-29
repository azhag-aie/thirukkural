import type { AthikaramNode, GravityWell, VirtueId } from "@/types/universe";

export const VIRTUE_IDS: VirtueId[] = ["anbudaimai", "kalvi", "vaimai", "natpu"];

export const DEFAULT_VIRTUE_WEIGHTS: Record<VirtueId, number> = {
  anbudaimai: 1,
  kalvi: 1,
  vaimai: 1,
  natpu: 1,
};

/** Total remaining active weighted support ratio below which a chapter lifts off */
export const DETACH_THRESHOLD = 0.32;

const WELL_SIGMA_FACTOR = 0.62;
const GRAVITY_BOUNDS = 21.5;

export function wellElevation(
  x: number,
  z: number,
  wells: GravityWell[],
  weights?: Record<VirtueId, number>
): number {
  let y = 0;
  for (let i = 0; i < wells.length; i++) {
    const w = wells[i];
    const scale = weights ? (weights[w.id] ?? 1) : 1;
    if (scale <= 0) continue;
    const dx = x - w.pos[0];
    const dz = z - w.pos[2];
    const d2 = dx * dx + dz * dz;
    const sigma2 = (w.radius * WELL_SIGMA_FACTOR) ** 2;
    y -= scale * w.depth * Math.exp(-d2 / (2 * sigma2));
  }
  return y;
}

export function getDominantVirtue(
  dependencies: Partial<Record<VirtueId, number>>,
  weights: Record<VirtueId, number>
): VirtueId | null {
  let bestId: VirtueId | null = null;
  let bestScore = 0;
  for (let i = 0; i < VIRTUE_IDS.length; i++) {
    const vid = VIRTUE_IDS[i];
    const depW = dependencies[vid];
    if (!depW) continue;
    const active = depW * (weights[vid] ?? 0);
    if (active > bestScore) {
      bestScore = active;
      bestId = vid;
    }
  }
  return bestId;
}

export function isChapterDetachedWeighted(
  dependencies: Partial<Record<VirtueId, number>>,
  weights: Record<VirtueId, number>
): boolean {
  let totalFull = 0;
  let totalActive = 0;
  for (let i = 0; i < VIRTUE_IDS.length; i++) {
    const vid = VIRTUE_IDS[i];
    const depW = dependencies[vid];
    if (!depW) continue;
    totalFull += depW;
    totalActive += depW * (weights[vid] ?? 0);
  }
  if (totalFull <= 0) return false;
  return totalActive / totalFull < DETACH_THRESHOLD;
}

/**
 * Computes live gravity target position into `out` with zero heap allocations.
 * Uses delta from resting weighted centroid so weights={1,1,1,1} matches
 * pre-baked node.coords.gravity exactly with zero jump on mode entry.
 * Returns true if the chapter is detached.
 */
export function computeGravityTarget(
  node: AthikaramNode,
  wells: GravityWell[],
  weights: Record<VirtueId, number>,
  out: { x: number; y: number; z: number }
): boolean {
  for (let i = 0; i < wells.length; i++) {
    const w = wells[i];
    if (w.chapterId === node.id) {
      const active = weights[w.id] ?? 1;
      out.x = w.pos[0];
      out.z = w.pos[2];
      out.y = wellElevation(w.pos[0], w.pos[2], wells, weights) + (active > 0.05 ? 0.85 : 0.2);
      return false;
    }
  }

  let fullX = 0;
  let fullZ = 0;
  let fullSum = 0;
  let liveX = 0;
  let liveZ = 0;
  let liveSum = 0;

  for (let i = 0; i < wells.length; i++) {
    const w = wells[i];
    const depW = node.dependencies[w.id];
    if (!depW) continue;
    fullX += w.pos[0] * depW;
    fullZ += w.pos[2] * depW;
    fullSum += depW;

    const actW = depW * (weights[w.id] ?? 0);
    if (actW > 0) {
      liveX += w.pos[0] * actW;
      liveZ += w.pos[2] * actW;
      liveSum += actW;
    }
  }

  const detached = fullSum > 0 && liveSum / fullSum < DETACH_THRESHOLD;
  let dx = 0;
  let dz = 0;
  if (fullSum > 0 && liveSum > 0.001) {
    dx = (liveX / liveSum - fullX / fullSum) * 0.82;
    dz = (liveZ / liveSum - fullZ / fullSum) * 0.82;
  }

  const base = node.coords.gravity;
  const x = Math.max(-GRAVITY_BOUNDS, Math.min(GRAVITY_BOUNDS, base[0] + dx));
  const z = Math.max(-GRAVITY_BOUNDS, Math.min(GRAVITY_BOUNDS, base[2] + dz));
  out.x = x;
  out.z = z;
  out.y = wellElevation(x, z, wells, weights) + 0.55;
  return detached;
}

export function computeGravityMetrics(
  nodes: AthikaramNode[],
  virtueChapterSet: Set<number>,
  weights: Record<VirtueId, number>
): { total: number; detached: number; reparented: number; stabilityPct: number } {
  let total = 0;
  let detached = 0;
  let reparented = 0;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (virtueChapterSet.has(n.id)) continue;
    total += 1;
    if (isChapterDetachedWeighted(n.dependencies, weights)) {
      detached += 1;
      continue;
    }
    const baseDom = getDominantVirtue(n.dependencies, DEFAULT_VIRTUE_WEIGHTS);
    const liveDom = getDominantVirtue(n.dependencies, weights);
    if (baseDom && liveDom && baseDom !== liveDom) {
      reparented += 1;
    }
  }

  const stabilityPct = total > 0 ? Math.max(0, Math.round(((total - detached) / total) * 100)) : 100;
  return { total, detached, reparented, stabilityPct };
}

/** Sample 11 points (0%..100%) varying one virtue while holding others at current values */
export function computeStabilityCurve(
  nodes: AthikaramNode[],
  virtueChapterSet: Set<number>,
  weights: Record<VirtueId, number>,
  varyVirtue: VirtueId
): number[] {
  const probe: Record<VirtueId, number> = { ...weights };
  const pts: number[] = [];
  for (let step = 0; step <= 10; step++) {
    probe[varyVirtue] = step / 10;
    pts.push(computeGravityMetrics(nodes, virtueChapterSet, probe).stabilityPct);
  }
  return pts;
}
