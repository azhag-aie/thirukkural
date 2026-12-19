import type { PaalKey, ThemeId } from "@/types/universe";

export interface ThemePalette {
  id: ThemeId;
  labelTamil: string;
  labelEnglish: string;
  isLight: boolean;
  swatch: string;
  canvasBg: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  starColor: string;
  starOpacity: number;
  gridColor: string;
  gridOpacity: number;
  waterShallow: string;
  waterDeep: string;
  waterFresnel: string;
  linkOpacity: number;
  paal: Record<PaalKey, string>;
  onPaal: Record<PaalKey, string>;
  paalDim: string;
}

export const THEME_ORDER: ThemeId[] = [
  "cosmic-dark",
  "abyss-blue",
  "daylight",
  "palm-leaf",
];

export const THEMES: Record<ThemeId, ThemePalette> = {
  "cosmic-dark": {
    id: "cosmic-dark",
    labelTamil: "விண்வெளி",
    labelEnglish: "Cosmic Dark",
    isLight: false,
    swatch: "#050711",
    canvasBg: "#050711",
    fogColor: "#050711",
    fogNear: 52,
    fogFar: 138,
    starColor: "#dbeafe",
    starOpacity: 0.78,
    gridColor: "#334155",
    gridOpacity: 0.42,
    waterShallow: "#0d2847",
    waterDeep: "#040d1d",
    waterFresnel: "#38bdf8",
    linkOpacity: 0.34,
    paal: {
      aram: "#f59e0b",
      porul: "#10b981",
      inbam: "#f43f5e",
    },
    onPaal: {
      aram: "#050711",
      porul: "#050711",
      inbam: "#050711",
    },
    paalDim: "#334155",
  },
  "abyss-blue": {
    id: "abyss-blue",
    labelTamil: "ஆழ்கடல்",
    labelEnglish: "Abyss Blue",
    isLight: false,
    swatch: "#04101f",
    canvasBg: "#04101f",
    fogColor: "#06182c",
    fogNear: 48,
    fogFar: 132,
    starColor: "#bae6fd",
    starOpacity: 0.72,
    gridColor: "#0ea5e9",
    gridOpacity: 0.34,
    waterShallow: "#0b4f6c",
    waterDeep: "#031627",
    waterFresnel: "#22d3ee",
    linkOpacity: 0.36,
    paal: {
      aram: "#fbbf24",
      porul: "#2dd4bf",
      inbam: "#fb7185",
    },
    onPaal: {
      aram: "#04101f",
      porul: "#04101f",
      inbam: "#04101f",
    },
    paalDim: "#1e3a5f",
  },
  daylight: {
    id: "daylight",
    labelTamil: "பகல் ஒளி",
    labelEnglish: "Daylight",
    isLight: true,
    swatch: "#f1f5f9",
    canvasBg: "#f1f5f9",
    fogColor: "#e2e8f0",
    fogNear: 58,
    fogFar: 145,
    starColor: "#64748b",
    starOpacity: 0.32,
    gridColor: "#64748b",
    gridOpacity: 0.36,
    waterShallow: "#7dd3fc",
    waterDeep: "#0284c7",
    waterFresnel: "#e0f2fe",
    linkOpacity: 0.38,
    paal: {
      aram: "#b45309",
      porul: "#047857",
      inbam: "#be123c",
    },
    onPaal: {
      aram: "#ffffff",
      porul: "#ffffff",
      inbam: "#ffffff",
    },
    paalDim: "#cbd5e1",
  },
  "palm-leaf": {
    id: "palm-leaf",
    labelTamil: "ஓலைச்சுவடி",
    labelEnglish: "Palm-Leaf Paper",
    isLight: true,
    swatch: "#f3e8d0",
    canvasBg: "#f3e8d0",
    fogColor: "#e6d5b3",
    fogNear: 56,
    fogFar: 140,
    starColor: "#785a38",
    starOpacity: 0.28,
    gridColor: "#8c6d46",
    gridOpacity: 0.36,
    waterShallow: "#bfa170",
    waterDeep: "#5e4626",
    waterFresnel: "#fef3c7",
    linkOpacity: 0.4,
    paal: {
      aram: "#9a5b08",
      porul: "#166534",
      inbam: "#9f1239",
    },
    onPaal: {
      aram: "#ffffff",
      porul: "#ffffff",
      inbam: "#ffffff",
    },
    paalDim: "#d4c3a3",
  },
};
