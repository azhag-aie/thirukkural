import type { ProsodyFilter, ProsodyIndex } from "@/types/universe";

export const PROSODY_BITS = {
  EDUGAI_BASE: 1,
  EDUGAI_EXACT: 2,
  MONAI_BASE: 4,
  MONAI_EXACT: 8,
  REPEAT: 16,
  SANDHI53: 32,
  IYAIBU: 64,
} as const;

export interface DecodedProsody {
  kuralNumber: number;
  chapterId: number;
  slot: number; // 0..9
  edugaiBase: boolean;
  edugaiExact: boolean;
  monaiBase: boolean;
  monaiExact: boolean;
  repeat: boolean;
  sandhi53: boolean;
  iyaibu: boolean;
  graphemeLen: number;
}

export interface ChapterProsodyStats {
  chapterId: number;
  edugaiCount: number;
  edugaiExactCount: number;
  monaiCount: number;
  dualCount: number;
  repeatCount: number;
  sandhi53Count: number;
  iyaibuCount: number;
  avgLen: number;
}

export function decodeProsodyEntry(
  entry: [number, number],
  zeroIndex: number
): DecodedProsody {
  const mask = entry[0];
  return {
    kuralNumber: zeroIndex + 1,
    chapterId: Math.floor(zeroIndex / 10) + 1,
    slot: zeroIndex % 10,
    edugaiBase: (mask & PROSODY_BITS.EDUGAI_BASE) !== 0,
    edugaiExact: (mask & PROSODY_BITS.EDUGAI_EXACT) !== 0,
    monaiBase: (mask & PROSODY_BITS.MONAI_BASE) !== 0,
    monaiExact: (mask & PROSODY_BITS.MONAI_EXACT) !== 0,
    repeat: (mask & PROSODY_BITS.REPEAT) !== 0,
    sandhi53: (mask & PROSODY_BITS.SANDHI53) !== 0,
    iyaibu: (mask & PROSODY_BITS.IYAIBU) !== 0,
    graphemeLen: entry[1],
  };
}

export function matchesProsodyFilter(
  d: DecodedProsody,
  filter: ProsodyFilter
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "edugai":
      return d.edugaiBase;
    case "monai":
      return d.monaiBase;
    case "dual":
      return d.edugaiBase && d.monaiBase;
    case "repeat":
      return d.repeat;
    case "sandhi53":
      return d.sandhi53;
    case "iyaibu":
      return d.iyaibu;
  }
}

export function computeChapterProsodyStats(
  index: ProsodyIndex
): ChapterProsodyStats[] {
  const stats: ChapterProsodyStats[] = Array.from({ length: 133 }, (_, i) => ({
    chapterId: i + 1,
    edugaiCount: 0,
    edugaiExactCount: 0,
    monaiCount: 0,
    dualCount: 0,
    repeatCount: 0,
    sandhi53Count: 0,
    iyaibuCount: 0,
    avgLen: 0,
  }));

  for (let i = 0; i < index.k.length && i < 1330; i++) {
    const d = decodeProsodyEntry(index.k[i], i);
    const st = stats[d.chapterId - 1];
    if (d.edugaiBase) st.edugaiCount += 1;
    if (d.edugaiExact) st.edugaiExactCount += 1;
    if (d.monaiBase) st.monaiCount += 1;
    if (d.edugaiBase && d.monaiBase) st.dualCount += 1;
    if (d.repeat) st.repeatCount += 1;
    if (d.sandhi53) st.sandhi53Count += 1;
    if (d.iyaibu) st.iyaibuCount += 1;
    st.avgLen += d.graphemeLen;
  }

  for (const st of stats) {
    st.avgLen = Math.round((st.avgLen / 10) * 10) / 10;
  }
  return stats;
}

export function matchingChaptersForProsody(
  index: ProsodyIndex,
  filter: ProsodyFilter
): Set<number> | null {
  if (filter === "all") return null;
  const set = new Set<number>();
  for (let i = 0; i < index.k.length && i < 1330; i++) {
    const d = decodeProsodyEntry(index.k[i], i);
    if (matchesProsodyFilter(d, filter)) {
      set.add(d.chapterId);
    }
  }
  return set;
}

export function prosodyBadges(d: DecodedProsody): string[] {
  const tags: string[] = [];
  if (d.edugaiExact) tags.push("Edugai exact");
  else if (d.edugaiBase) tags.push("Edugai base");
  if (d.monaiExact) tags.push("Monai exact");
  else if (d.monaiBase) tags.push("Monai base");
  if (d.repeat) tags.push("Repeat opener");
  if (d.sandhi53) tags.push("5+3 sandhi");
  if (d.iyaibu) tags.push("Iyaibu end");
  return tags;
}
