import type { AthikaramNode, EthicsFilter, PaalKey } from "@/types/universe";

/** Verified classical virtue/vice and complementary mirror chapter pairs */
export const MIRROR_PAIRS: ReadonlyArray<[number, number, string]> = [
  [40, 41, "Learning vs Non-learning"],
  [55, 56, "Just vs Unjust Rule"],
  [79, 82, "True vs Harmful Friendship"],
  [30, 29, "Veracity vs Non-stealing"],
  [16, 31, "Forbearance vs Restraint from Anger"],
  [42, 41, "Listening vs Ignorance"],
  [43, 85, "Wisdom vs Folly"],
  [96, 108, "Nobility vs Baseness"],
  [17, 22, "Non-envy vs Benevolence"],
  [61, 60, "Freedom from Sloth vs Energy"],
  [63, 62, "Unshaken in Adversity vs Effort"],
  [73, 72, "Fearlessness vs Reading the Council"],
];

export const MIRROR_PAIR_IDS: ReadonlySet<number> = new Set(
  MIRROR_PAIRS.flatMap(([a, b]) => [a, b])
);

export interface EthicsSummary {
  negTitleCount: number;
  taNegKurals: number;
  enNegKurals: number;
  simileKurals: number;
  pairCount: number;
}

export function computeEthicsSummary(nodes: AthikaramNode[]): EthicsSummary {
  let negTitleCount = 0;
  let taNegKurals = 0;
  let enNegKurals = 0;
  let simileKurals = 0;

  for (const n of nodes) {
    const p = n.polarity;
    if (!p) continue;
    taNegKurals += p[0];
    enNegKurals += p[1];
    simileKurals += p[2];
    if (p[3] === 1) negTitleCount += 1;
  }

  return {
    negTitleCount,
    taNegKurals,
    enNegKurals,
    simileKurals,
    pairCount: MIRROR_PAIRS.length,
  };
}

export function matchesEthicsFilter(
  node: AthikaramNode,
  filter: EthicsFilter,
  paalFilter: PaalKey | "all"
): boolean {
  if (paalFilter !== "all" && node.paalKey !== paalFilter) return false;
  const p = node.polarity ?? [0, 0, 0, 0];
  switch (filter) {
    case "all":
      return true;
    case "negTitle":
      return p[3] === 1;
    case "taNeg":
      return p[0] >= 3;
    case "enNeg":
      return p[1] >= 5;
    case "simile":
      return p[2] > 0;
    case "pairs":
      return MIRROR_PAIR_IDS.has(node.id);
  }
}

export function filterEthicsNodes(
  nodes: AthikaramNode[],
  filter: EthicsFilter,
  paalFilter: PaalKey | "all"
): Set<number> | null {
  if (filter === "all" && paalFilter === "all") return null;
  const set = new Set<number>();
  for (const n of nodes) {
    if (matchesEthicsFilter(n, filter, paalFilter)) set.add(n.id);
  }
  return set;
}
