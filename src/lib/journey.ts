import type {
  AthikaramNode,
  AtlasTab,
  EthicsFilter,
  JourneyState,
  JourneyStop,
  LensMode,
  ProsodyFilter,
  RibbonLayer,
  ScholarStyleFilter,
  ThemeId,
  ViewMode,
  VirtueId,
} from "@/types/universe";
import { THEMES } from "@/lib/themes";
import { DEFAULT_VIRTUE_WEIGHTS, VIRTUE_IDS } from "@/lib/gravity";

const VALID_MODES = new Set<ViewMode>(["universe", "helix", "gravity", "ullurai"]);
const VALID_THEMES = new Set<ThemeId>(["cosmic-dark", "abyss-blue", "daylight", "palm-leaf"]);
const VALID_LENSES = new Set<LensMode>(["paal", "spread", "voice"]);
const VALID_RIBBON_LAYERS = new Set<RibbonLayer>(["cross", "same", "orphans", "helix", "concordance"]);
const VALID_ATLAS_TABS = new Set<AtlasTab>(["spine", "prosody", "scholars", "ethics"]);
const VALID_PROSODY_FILTERS = new Set<ProsodyFilter>(["all", "edugai", "monai", "dual", "repeat", "sandhi53", "iyaibu"]);
const VALID_SCHOLAR_FILTERS = new Set<ScholarStyleFilter>(["all", "ties", "mvParen", "spQuestion", "klLead"]);
const VALID_ETHICS_FILTERS = new Set<EthicsFilter>(["all", "negTitle", "taNeg", "enNeg", "simile", "pairs"]);
const MAX_STOPS = 12;

export interface StarterJourney {
  id: string;
  tamil: string;
  english: string;
  stops: JourneyStop[];
  mode: ViewMode;
}

export const STARTER_JOURNEYS: StarterJourney[] = [
  {
    id: "resilience",
    tamil: "புயலிலிருந்து உறுதிக்கு",
    english: "Storm to Steadiness",
    mode: "universe",
    stops: [
      { c: 63, k: 621 },
      { c: 31, k: 301 },
      { c: 67, k: 661 },
      { c: 95, k: 941 },
    ],
  },
  {
    id: "love",
    tamil: "முப்பால் அன்புப் பயணம்",
    english: "Love Across Three Paals",
    mode: "universe",
    stops: [
      { c: 8, k: 71 },
      { c: 22, k: 211 },
      { c: 110, k: 1091 },
      { c: 133, k: 1321 },
    ],
  },
  {
    id: "leadership",
    tamil: "அறிவிலிருந்து அற ஆட்சி",
    english: "Wisdom to Just Leadership",
    mode: "gravity",
    stops: [
      { c: 40, k: 391 },
      { c: 55, k: 541 },
      { c: 79, k: 781 },
      { c: 104, k: 1031 },
    ],
  },
];

export function pickStarterJourney(chapterId: number): StarterJourney {
  const direct = STARTER_JOURNEYS.find((j) => j.stops.some((s) => s.c === chapterId));
  if (direct) return direct;
  if (chapterId <= 38) return STARTER_JOURNEYS[1];
  if (chapterId <= 108) return STARTER_JOURNEYS[2];
  return STARTER_JOURNEYS[1];
}

function clampInt(raw: string | undefined, min: number, max: number): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

export function encodeJourney(state: Partial<JourneyState>): string {
  const params = new URLSearchParams();
  if (state.stops && state.stops.length > 0) {
    const clean = state.stops.slice(0, MAX_STOPS).map((s) => (s.k ? `${s.c}:${s.k}` : `${s.c}`));
    params.set("j", clean.join(","));
  }
  if (state.mode && state.mode !== "universe") params.set("m", state.mode);
  if (state.theme && state.theme !== "cosmic-dark") params.set("t", state.theme);
  if (state.lens && state.lens !== "paal") params.set("l", state.lens);
  if (state.terms && state.terms.length > 0) {
    params.set("q", state.terms.slice(0, 2).join(","));
  }
  if (state.virtueWeights) {
    const isDefault = VIRTUE_IDS.every((v) => Math.abs((state.virtueWeights?.[v] ?? 1) - 1) < 0.01);
    if (!isDefault) {
      params.set(
        "v",
        VIRTUE_IDS.map((v) => Math.round(Math.max(0, Math.min(1, state.virtueWeights?.[v] ?? 1)) * 100)).join(",")
      );
    }
  }
  const openAtlas = Boolean(state.atlasOpen ?? state.ribbonOpen);
  if (openAtlas) params.set("atl", "1");
  if (state.atlasTab && state.atlasTab !== "spine") {
    params.set("tab", state.atlasTab);
  }
  if (state.ribbonLayer && state.ribbonLayer !== "cross") {
    params.set("rl", state.ribbonLayer);
  }
  if (state.prosodyFilter && state.prosodyFilter !== "all") {
    params.set("pf", state.prosodyFilter);
  }
  if (state.scholarFilter && state.scholarFilter !== "all") {
    params.set("sf", state.scholarFilter);
  }
  if (state.ethicsFilter && state.ethicsFilter !== "all") {
    params.set("ef", state.ethicsFilter);
  }
  return params.toString();
}

export function decodeJourney(search: string): Partial<JourneyState> | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const out: Partial<JourneyState> = {};
  let hasAny = false;

  const jRaw = params.get("j");
  if (jRaw) {
    const stops: JourneyStop[] = [];
    for (const part of jRaw.split(",").slice(0, MAX_STOPS)) {
      const [cStr, kStr] = part.trim().split(":");
      const c = clampInt(cStr, 1, 133);
      if (c == null) continue;
      const k = clampInt(kStr, 1, 1330);
      stops.push(k != null ? { c, k } : { c });
    }
    if (stops.length > 0) {
      out.stops = stops;
      hasAny = true;
    }
  }

  const mRaw = params.get("m") as ViewMode | null;
  if (mRaw && VALID_MODES.has(mRaw)) {
    out.mode = mRaw;
    hasAny = true;
  }

  const tRaw = params.get("t") as ThemeId | null;
  if (tRaw && VALID_THEMES.has(tRaw)) {
    out.theme = tRaw;
    hasAny = true;
  }

  const lRaw = params.get("l") as LensMode | null;
  if (lRaw && VALID_LENSES.has(lRaw)) {
    out.lens = lRaw;
    hasAny = true;
  }

  const qRaw = params.get("q");
  if (qRaw) {
    const terms = qRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2);
    if (terms.length > 0) {
      out.terms = terms;
      hasAny = true;
    }
  }

  const vRaw = params.get("v");
  if (vRaw) {
    const parts = vRaw.split(",");
    if (parts.length === 4) {
      const weights: Record<VirtueId, number> = { ...DEFAULT_VIRTUE_WEIGHTS };
      let ok = true;
      VIRTUE_IDS.forEach((vid, idx) => {
        const pct = clampInt(parts[idx]?.trim(), 0, 100);
        if (pct == null) ok = false;
        else weights[vid] = pct / 100;
      });
      if (ok) {
        out.virtueWeights = weights;
        hasAny = true;
      }
    }
  }

  if (params.get("atl") === "1") {
    out.atlasOpen = true;
    out.ribbonOpen = true;
    hasAny = true;
  } else if (params.get("rib") === "1") {
    out.atlasOpen = true;
    out.ribbonOpen = true;
    out.atlasTab = "spine";
    hasAny = true;
  }
  const tabRaw = params.get("tab") as AtlasTab | null;
  if (tabRaw && VALID_ATLAS_TABS.has(tabRaw)) {
    out.atlasTab = tabRaw;
    hasAny = true;
  }
  const rlRaw = params.get("rl") as RibbonLayer | null;
  if (rlRaw && VALID_RIBBON_LAYERS.has(rlRaw)) {
    out.ribbonLayer = rlRaw;
    hasAny = true;
  }
  const pfRaw = params.get("pf") as ProsodyFilter | null;
  if (pfRaw && VALID_PROSODY_FILTERS.has(pfRaw)) {
    out.prosodyFilter = pfRaw;
    hasAny = true;
  }
  const sfRaw = params.get("sf") as ScholarStyleFilter | null;
  if (sfRaw && VALID_SCHOLAR_FILTERS.has(sfRaw)) {
    out.scholarFilter = sfRaw;
    hasAny = true;
  }
  const efRaw = params.get("ef") as EthicsFilter | null;
  if (efRaw && VALID_ETHICS_FILTERS.has(efRaw)) {
    out.ethicsFilter = efRaw;
    hasAny = true;
  }

  return hasAny ? out : null;
}

export function buildShareUrl(state: Partial<JourneyState>): string {
  const query = encodeJourney(state);
  const base =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : "";
  return query ? `${base}?${query}` : base;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface JourneySvgOptions {
  theme: ThemeId;
  mode: ViewMode;
  nodes: AthikaramNode[];
  projectedCoords: Array<{ id: number; x: number; y: number }>; // normalized 0..1
  trailIds: number[];
  activeTerms?: string[];
  title?: string;
}

export function renderJourneySvg(opts: JourneySvgOptions): string {
  const W = 1200;
  const H = 630;
  const palette = THEMES[opts.theme];
  const bg = palette.canvasBg;
  const fg = palette.isLight ? "#1f2937" : "#f1f5f9";
  const muted = palette.isLight ? "#64748b" : "#94a3b8";
  const accent = palette.isLight ? "#b45309" : "#fbbf24";

  const coordById = new Map<number, { x: number; y: number }>();
  for (const p of opts.projectedCoords) {
    coordById.set(p.id, {
      x: 70 + p.x * (W - 140),
      y: 96 + p.y * (H - 210),
    });
  }
  const nodeById = new Map(opts.nodes.map((n) => [n.id, n]));
  const trailSet = new Set(opts.trailIds);

  const dots = opts.nodes
    .map((n) => {
      const pt = coordById.get(n.id);
      if (!pt) return "";
      const active = trailSet.has(n.id);
      const r = active ? 8 : 3.2;
      const op = active ? 1 : palette.isLight ? 0.35 : 0.4;
      return `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${r}" fill="${palette.paal[n.paalKey]}" opacity="${op}" />`;
    })
    .join("");

  const arcs: string[] = [];
  for (let i = 0; i < opts.trailIds.length - 1; i++) {
    const a = coordById.get(opts.trailIds[i]);
    const b = coordById.get(opts.trailIds[i + 1]);
    if (!a || !b) continue;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - Math.min(85, Math.hypot(b.x - a.x, b.y - a.y) * 0.22);
    arcs.push(
      `<path d="M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" opacity="0.88" />`
    );
  }

  const badges = opts.trailIds
    .map((id, idx) => {
      const pt = coordById.get(id);
      const node = nodeById.get(id);
      if (!pt || !node) return "";
      const label = `#${node.id} ${node.english}`;
      return [
        `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="13" fill="${bg}" stroke="${palette.paal[node.paalKey]}" stroke-width="2.5" />`,
        `<text x="${pt.x.toFixed(1)}" y="${(pt.y + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${fg}" font-family="system-ui, sans-serif">${idx + 1}</text>`,
        `<text x="${pt.x.toFixed(1)}" y="${(pt.y - 20).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="600" fill="${fg}" font-family="Noto Serif Tamil, system-ui, serif">${escapeXml(label)}</text>`,
      ].join("");
    })
    .join("");

  const footerItems = opts.trailIds
    .slice(0, 6)
    .map((id, idx) => {
      const n = nodeById.get(id);
      return n ? `${idx + 1}. ${n.tamil} (#${n.id})` : "";
    })
    .filter(Boolean)
    .join("  ·  ");

  const headline = opts.title || "Thirukkural 3D Constellation Journey";
  const sub = opts.activeTerms && opts.activeTerms.length > 0
    ? `Mode: ${opts.mode}  ·  Concordance: ${opts.activeTerms.join(" × ")}`
    : `Mode: ${opts.mode}  ·  ${opts.trailIds.length} chapters connected across Aram, Porul & Inbam`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="${bg}" />`,
    `<rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="28" fill="none" stroke="${muted}" stroke-opacity="0.25" stroke-width="1.5" />`,
    `<text x="58" y="68" font-size="26" font-weight="700" fill="${fg}" font-family="Noto Serif Tamil, system-ui, serif">திருக்குறள் பிரபஞ்சம் · ${escapeXml(headline)}</text>`,
    `<text x="58" y="96" font-size="14" fill="${muted}" font-family="system-ui, sans-serif">${escapeXml(sub)}</text>`,
    dots,
    arcs.join(""),
    badges,
    `<line x1="58" y1="${H - 86}" x2="${W - 58}" y2="${H - 86}" stroke="${muted}" stroke-opacity="0.22" />`,
    `<text x="58" y="${H - 54}" font-size="15" font-weight="600" fill="${fg}" font-family="Noto Serif Tamil, system-ui, serif">${escapeXml(footerItems)}</text>`,
    `<text x="${W - 58}" y="${H - 54}" text-anchor="end" font-size="13" fill="${muted}" font-family="system-ui, sans-serif">${escapeXml(palette.labelEnglish)}</text>`,
    `</svg>`,
  ].join("");
}

export function downloadTextFile(content: string, mime: string, filename: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportSvgAsPng(
  svgString: string,
  width: number,
  height: number,
  filename: string
): Promise<boolean> {
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.width = width;
    img.height = height;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG image load failed"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(url);
      return false;
    }
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(url);
    const pngUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    downloadTextFile(svgString, "image/svg+xml;charset=utf-8", filename.replace(/\.png$/i, ".svg"));
    return false;
  }
}
