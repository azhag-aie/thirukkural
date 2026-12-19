import type { PaalKey } from "@/types/universe";

export type MoodId =
  | "stressed"
  | "angry"
  | "heartbroken"
  | "focus"
  | "leading"
  | "grateful";

export interface MoodPreset {
  id: MoodId;
  tamil: string;
  english: string;
  color: string;
  bestChapterId: number;
  bestKural: number;
  tagline: string;
  chapterIds: number[];
  paalKey: PaalKey;
}

export const MOODS: MoodPreset[] = [
  {
    id: "stressed",
    tamil: "மனம் சோர்வா?",
    english: "Stressed",
    color: "#38bdf8",
    bestChapterId: 63,
    bestKural: 621,
    tagline: "Smile in trouble — it loses power over you.",
    chapterIds: [16, 62, 63, 67, 95],
    paalKey: "porul",
  },
  {
    id: "angry",
    tamil: "கோபமா?",
    english: "Angry",
    color: "#fb923c",
    bestChapterId: 31,
    bestKural: 301,
    tagline: "True strength is guarding your own anger.",
    chapterIds: [16, 30, 31, 32],
    paalKey: "aram",
  },
  {
    id: "heartbroken",
    tamil: "பிரிவா? / காதல்",
    english: "Heartbroken",
    color: "#f43f5e",
    bestChapterId: 116,
    bestKural: 1151,
    tagline: "Distance hurts most when love is deepest.",
    chapterIds: [110, 111, 116, 118, 130, 133],
    paalKey: "inbam",
  },
  {
    id: "focus",
    tamil: "கவனம் / கல்வி",
    english: "Need Focus",
    color: "#10b981",
    bestChapterId: 40,
    bestKural: 391,
    tagline: "Learn deeply, then live what you learned.",
    chapterIds: [40, 42, 43, 47, 49, 67],
    paalKey: "porul",
  },
  {
    id: "leading",
    tamil: "தலைமை",
    english: "Leading People",
    color: "#a78bfa",
    bestChapterId: 55,
    bestKural: 541,
    tagline: "Fair judgment builds lasting trust.",
    chapterIds: [39, 47, 49, 55, 62, 79],
    paalKey: "porul",
  },
  {
    id: "grateful",
    tamil: "நன்றி உணர்வு",
    english: "Grateful",
    color: "#f59e0b",
    bestChapterId: 11,
    bestKural: 101,
    tagline: "An unasked kindness outweighs heaven and earth.",
    chapterIds: [8, 11, 22, 79, 104],
    paalKey: "aram",
  },
];
