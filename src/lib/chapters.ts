import fs from "node:fs";
import path from "node:path";

export interface RawKural {
  kural_number: number;
  line1: string;
  line2: string;
  urai: {
    mu_varadarajanar: string;
    solomon_pappaiah: string;
    kalaignar: string;
  };
  english_translation: string;
  english_explanation: string;
  transliteration: string;
}

export interface RawChapter {
  athikaram_number: number;
  athikaram_tamil: string;
  athikaram_english: string;
  paal: string;
  iyal: string;
  kurals: RawKural[];
}

let cached: RawChapter[] | null = null;

export function getAllChapters(): RawChapter[] {
  if (cached) return cached;
  const p = path.join(process.cwd(), "src", "data", "thirukkural_athikaram_wise.json");
  cached = JSON.parse(fs.readFileSync(p, "utf-8")) as RawChapter[];
  return cached;
}

export function getChapterById(id: number): RawChapter | null {
  return getAllChapters().find((c) => c.athikaram_number === id) ?? null;
}

export function displayPaal(paal: string): { ta: string; en: string; color: string } {
  if (paal === "அறத்துப்பால்") {
    return { ta: "அறத்துப்பால்", en: "Aram (Virtue)", color: "#f59e0b" };
  }
  if (paal === "பொருட்பால்") {
    return { ta: "பொருட்பால்", en: "Porul (Wealth & Polity)", color: "#10b981" };
  }
  return { ta: "இன்பத்துப்பால்", en: "Inbam (Love)", color: "#f43f5e" };
}
