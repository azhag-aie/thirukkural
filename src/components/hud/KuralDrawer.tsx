"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns3,
  Download,
  Navigation,
  Orbit,
  Play,
  RefreshCw,
  Share2,
  Square,
  Volume2,
  X,
} from "lucide-react";
import type {
  AthikaramNode,
  ChapterDetail,
  ConcordanceTermMeta,
  KuralDetail,
  PaalKey,
  ThemeId,
} from "@/types/universe";
import { THEMES } from "@/lib/themes";
import { speakTamil, stopTamilSpeech, type SeerBeat } from "@/lib/speech";
import { dataUrl } from "@/lib/paths";

// Grapheme-safe 3-stem extractor for highlighting shared phrasing across the 3 commentaries
const DIFF_SEGMENTER =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("ta", { granularity: "grapheme" })
    : null;
const DIFF_PUNCT = /[.,;?!:"'()\[\]{}\-—–\u200B-\u200D\uFEFF]/g;

function stem3(word: string): string {
  const clean = word.replace(DIFF_PUNCT, "").replace(/[கசதப]்$/u, "").trim();
  if (!clean) return "";
  if (!DIFF_SEGMENTER) return clean.slice(0, 4);
  const grs = [...DIFF_SEGMENTER.segment(clean)].map((x) => x.segment);
  if (grs.length < 2) return "";
  return grs.slice(0, Math.min(3, grs.length)).join("");
}

function getSharedUraiStems(u: KuralDetail["u"]): Set<string> {
  const counts = new Map<string, number>();
  for (const txt of [u.mv, u.kl, u.sp]) {
    const seen = new Set<string>();
    for (const raw of txt.split(/\s+/)) {
      const st = stem3(raw);
      if (st) seen.add(st);
    }
    for (const st of seen) counts.set(st, (counts.get(st) ?? 0) + 1);
  }
  const shared = new Set<string>();
  for (const [st, cnt] of counts.entries()) {
    if (cnt >= 2) shared.add(st);
  }
  return shared;
}

type Commentator = "mv" | "kl" | "sp";

const COMMENTATORS: Array<{ id: Commentator; label: string; full: string; barVar: string }> = [
  { id: "mv", label: "மு.வ.", full: "மு. வரதராசனார்", barVar: "var(--aram)" },
  { id: "kl", label: "கலைஞர்", full: "கலைஞர் மு. கருணாநிதி", barVar: "var(--porul)" },
  { id: "sp", label: "சாலமன் பாப்பையா", full: "சாலமன் பாப்பையா", barVar: "var(--ring)" },
];

export interface ConnectedChapter {
  id: number;
  tamil: string;
  english: string;
  paalKey: PaalKey;
  sharedConcepts: string[];
}

export interface ConcordanceSummary {
  terms: ConcordanceTermMeta[];
  chapterCount: number;
  kuralCount: number;
  sharedChapterCount: number;
  sharedKuralCount: number;
}

const chapterCache = new Map<number, ChapterDetail>();

interface KuralDrawerProps {
  node: AthikaramNode | null;
  highlightKural: number | null;
  connectedChapters: ConnectedChapter[];
  trailCount: number;
  lanternMode: boolean;
  reciting: boolean;
  activeSeer: SeerBeat | null;
  onToggleLanternMode: () => void;
  onToggleReciteChapter: () => void;
  onChapterMetaLoaded?: (meta: {
    chapterId: number;
    intraLinks: Array<[number, number, number]>;
    kuralWeights: number[];
    seerByKural: Record<number, [number, number]>;
    kurals: KuralDetail[];
  }) => void;
  onPlayJourney?: () => void;
  onCopyJourneyLink?: () => void;
  onExportPostcard?: (format: "svg" | "png") => void;
  journeyNotice?: string | null;
  onSelectKural: (kuralNumber: number) => void;
  theme: ThemeId;
  resolveTermKey: (rawToken: string) => string | null;
  getTermMeta: (key: string) => ConcordanceTermMeta | null;
  activeTerms: string[];
  concordanceSummary: ConcordanceSummary | null;
  concordanceSharedKurals: number[];
  onToggleTerm: (canonicalKey: string) => void;
  onClearTerms: () => void;
  onJumpConcordanceMatch: (dir: 1 | -1) => void;
  initialCompareSignal?: number;
  onClose: () => void;
  onNavigateChapter: (id: number, kuralNumber?: number) => void;
}

export default function KuralDrawer({
  node,
  highlightKural,
  connectedChapters,
  trailCount,
  lanternMode,
  reciting,
  activeSeer,
  onToggleLanternMode,
  onToggleReciteChapter,
  onChapterMetaLoaded,
  onPlayJourney,
  onCopyJourneyLink,
  onExportPostcard,
  journeyNotice,
  onSelectKural,
  theme,
  resolveTermKey,
  getTermMeta,
  activeTerms,
  concordanceSummary,
  concordanceSharedKurals,
  onToggleTerm,
  onClearTerms,
  onJumpConcordanceMatch,
  initialCompareSignal,
  onClose,
  onNavigateChapter,
}: KuralDrawerProps) {
  const [detail, setDetail] = useState<ChapterDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [commentator, setCommentator] = useState<Commentator>("mv");
  const [compareAll, setCompareAll] = useState(false);
  const [speakingKural, setSpeakingKural] = useState<number | null>(null);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [expandedMobile, setExpandedMobile] = useState(false);
  const [linksOpen, setLinksOpen] = useState(true);

  const listRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  // Restore focus cleanly when drawer closes
  useEffect(() => {
    if (node) {
      if (!prevFocusRef.current) {
        prevFocusRef.current = document.activeElement as HTMLElement | null;
      }
      window.setTimeout(() => closeBtnRef.current?.focus({ preventScroll: true }), 40);
    } else if (prevFocusRef.current) {
      prevFocusRef.current.focus({ preventScroll: true });
      prevFocusRef.current = null;
    }
  }, [node]);

  useEffect(() => {
    if (!node) {
      stopTamilSpeech();
      setSpeakingKural(null);
      setSpeechNotice(null);
      setExpandedMobile(false);
      return;
    }

    stopTamilSpeech();
    setSpeakingKural(null);
    setSpeechNotice(null);
    setError(null);
    setExpandedMobile(false);

    const emitMeta = (json: ChapterDetail) => {
      if (!onChapterMetaLoaded) return;
      const lens = json.kurals.map((k) => k.u.mv.length + k.u.kl.length + k.u.sp.length);
      const minL = Math.min(...lens);
      const maxL = Math.max(...lens);
      const span = Math.max(1, maxL - minL);
      const seerByKural: Record<number, [number, number]> = {};
      json.kurals.forEach((k) => {
        if (k.seer) seerByKural[k.n] = k.seer;
      });
      onChapterMetaLoaded({
        chapterId: json.id,
        intraLinks: json.intraLinks ?? [],
        kuralWeights: lens.map((l) => 0.82 + ((l - minL) / span) * 0.43),
        seerByKural,
        kurals: json.kurals,
      });
    };

    const cached = chapterCache.get(node.id);
    if (cached && retryCount === 0) {
      setDetail(cached);
      emitMeta(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setDetail(null); // Prevent stale scrollIntoView flash against previous chapter
    setLoading(true);
    fetch(dataUrl(`/data/kurals/${node.id}.json`))
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load chapter");
        return res.json() as Promise<ChapterDetail>;
      })
      .then((json) => {
        chapterCache.set(node.id, json);
        if (!cancelled) {
          setDetail(json);
          emitMeta(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load this chapter right now. Check your connection and try again.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [node, retryCount]);

  // Scroll highlighted kural into view smoothly when loaded
  useEffect(() => {
    if (!highlightKural || !detail || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-kural="${highlightKural}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightKural, detail]);

  // Open side-by-side 3-scholar view when jumped from Scholar Simplex
  useEffect(() => {
    if (initialCompareSignal && initialCompareSignal > 0) {
      setCompareAll(true);
    }
  }, [initialCompareSignal]);

  useEffect(() => {
    return () => stopTamilSpeech();
  }, []);

  if (!node) return null;

  const palette = THEMES[theme];
  const accent = palette.paal[node.paalKey];
  const onAccent = palette.onPaal[node.paalKey];

  const handleToggleSpeech = (
    e: React.MouseEvent,
    kuralNumber: number,
    line1: string,
    line2: string
  ) => {
    e.stopPropagation();
    if (speakingKural === kuralNumber) {
      stopTamilSpeech();
      setSpeakingKural(null);
      return;
    }
    setSpeechNotice(null);
    setSpeakingKural(kuralNumber);
    const res = speakTamil(`${line1} ${line2}`, {
      onEnd: () => setSpeakingKural(null),
      onError: (msg) => {
        setSpeakingKural(null);
        setSpeechNotice(msg);
      },
    });
    if (!res.ok) {
      setSpeakingKural(null);
      setSpeechNotice(res.reason ?? "Speech unavailable.");
    } else if (res.reason) {
      setSpeechNotice(res.reason);
    }
  };

  return (
    <aside
      aria-label={`Chapter ${node.id}: ${node.tamil}`}
      className={`glass-panel-strong fixed inset-x-0 bottom-0 z-40 flex h-[88dvh] flex-col overflow-hidden rounded-t-3xl transition-transform duration-300 ease-out select-text md:bottom-3 md:left-auto md:right-4 md:top-[var(--topbar-offset)] md:h-auto md:w-[var(--drawer-width)] md:max-w-[92vw] md:translate-y-0 md:rounded-3xl ${
        expandedMobile ? "translate-y-0" : "translate-y-[32dvh]"
      }`}
    >
      {/* Mobile drag/expand handle */}
      <button
        type="button"
        onClick={() => setExpandedMobile((v) => !v)}
        aria-label={expandedMobile ? "Show less of chapter panel" : "Expand chapter panel"}
        className="focus-ring flex min-h-9 w-full shrink-0 cursor-pointer items-center justify-center md:hidden"
      >
        <span className="h-1.5 w-12 rounded-full bg-current opacity-30" />
      </button>

      {/* Drawer Header */}
      <div className="shrink-0 border-b border-[var(--glass-border)] px-4 pb-3 pt-0.5 md:px-5 md:pt-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span
                className="rounded-full px-2.5 py-0.5"
                style={{ backgroundColor: accent, color: onAccent }}
              >
                <span className="font-tamil">{node.paal}</span>
              </span>
              <span className="font-tamil opacity-80">{node.iyal}</span>
              <span className="opacity-65">#{node.id}</span>
            </div>
            <h2 className="font-tamil mt-1.5 text-xl font-bold leading-snug">
              {node.tamil}
            </h2>
            <p className="text-xs opacity-75">
              {node.english} · Kurals {node.kuralStart}–{node.kuralEnd}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => {
              stopTamilSpeech();
              onClose();
            }}
            aria-label="Close chapter panel"
            className="focus-ring flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-[var(--surface-hover)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Concept chips + Prev/Next */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="hidden flex-wrap gap-1.5 md:flex">
            {node.concepts.slice(0, 4).map((c) => (
              <span
                key={c}
                className="font-tamil rounded-lg border border-[var(--glass-border)] px-2 py-0.5 text-[11px] opacity-85"
              >
                {c}
              </span>
            ))}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={node.id <= 1}
              onClick={() => onNavigateChapter(node.id - 1)}
              aria-label="Previous chapter"
              className="focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={node.id >= 133}
              onClick={() => onNavigateChapter(node.id + 1)}
              aria-label="Next chapter"
              className="focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Commentator Pills + View toggles */}
        <div className="mt-2 space-y-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="radiogroup"
            aria-label="Choose Tamil commentary"
          >
            {COMMENTATORS.map((c) => {
              const active = !compareAll && commentator === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={c.full}
                  onClick={() => {
                    setCompareAll(false);
                    setCommentator(c.id);
                  }}
                  className={`focus-ring font-tamil min-h-10 cursor-pointer rounded-xl px-3 py-1.5 text-xs transition-all ${
                    active
                      ? "font-semibold"
                      : "border border-[var(--glass-border)] opacity-85 hover:bg-[var(--surface-hover)]"
                  }`}
                  style={active ? { backgroundColor: accent, color: onAccent } : undefined}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleLanternMode}
              aria-pressed={lanternMode}
              className={`focus-ring flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                lanternMode
                  ? "border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--warning-text)]"
                  : "border-[var(--glass-border)] opacity-90 hover:bg-[var(--surface-hover)]"
              }`}
            >
              <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lanternMode ? "Exit 10-Kural view" : "10 Lanterns"}</span>
            </button>
            <button
              type="button"
              onClick={onToggleReciteChapter}
              aria-pressed={reciting}
              className={`focus-ring flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                reciting
                  ? "border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--warning-text)]"
                  : "border-[var(--glass-border)] opacity-90 hover:bg-[var(--surface-hover)]"
              }`}
            >
              {reciting ? (
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{reciting ? "Stop Recite" : "Recite"}</span>
            </button>
            <button
              type="button"
              onClick={() => setCompareAll((v) => !v)}
              aria-pressed={compareAll}
              className={`focus-ring flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                compareAll
                  ? "border-[var(--accent)] bg-[var(--surface-hover)] text-[var(--warning-text)]"
                  : "border-[var(--glass-border)] opacity-85 hover:bg-[var(--surface-hover)]"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All 3 views</span>
            </button>
          </div>
        </div>

        {concordanceSummary && concordanceSummary.terms.length > 0 && (
          <div
            className="mt-2 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)] p-2 text-[11px]"
            role="region"
            aria-label="Active word concordance filter"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {concordanceSummary.terms.map((t, idx) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onToggleTerm(t.key)}
                  title={`Remove ${t.key} (${t.basis} match)`}
                  className={`focus-ring font-tamil inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 font-semibold transition-colors ${
                    idx === 0
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "bg-[var(--surface-hover)] ring-2 ring-[var(--ring)]"
                  }`}
                >
                  <span>{t.key}</span>
                  <span className="font-sans text-[10px] font-normal opacity-80">
                    {t.chapterCount}ch · {t.basis}
                  </span>
                  <X className="h-3 w-3 opacity-80" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={onClearTerms}
                className="focus-ring ml-auto min-h-8 cursor-pointer rounded-lg px-1.5 text-[11px] opacity-75 hover:bg-[var(--surface-hover)] hover:opacity-100"
              >
                Clear
              </button>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="opacity-80">
                {concordanceSummary.terms.length === 2 ? (
                  concordanceSummary.sharedKuralCount > 0 ? (
                    <>
                      Shared: <strong>{concordanceSummary.sharedKuralCount}</strong> kurals in{" "}
                      <strong>{concordanceSummary.sharedChapterCount}</strong> ch
                    </>
                  ) : concordanceSummary.sharedChapterCount > 0 ? (
                    <>
                      0 shared kurals · <strong>{concordanceSummary.sharedChapterCount}</strong>{" "}
                      shared ch
                    </>
                  ) : (
                    <>0 shared kurals · showing both terms</>
                  )
                ) : (
                  <>
                    <strong>{concordanceSummary.chapterCount}</strong> chapters ·{" "}
                    <strong>{concordanceSummary.kuralCount}</strong> kurals · pick 2nd word to intersect
                  </>
                )}
              </span>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onJumpConcordanceMatch(-1)}
                  aria-label="Previous matching chapter"
                  className="focus-ring flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg hover:bg-[var(--surface-hover)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onJumpConcordanceMatch(1)}
                  aria-label="Next matching chapter"
                  className="focus-ring flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg hover:bg-[var(--surface-hover)]"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            {concordanceSharedKurals.length > 0 && (
              <div className="thin-scroll mt-1 flex gap-1 overflow-x-auto pb-0.5">
                {concordanceSharedKurals.slice(0, 8).map((kn) => (
                  <button
                    key={kn}
                    type="button"
                    onClick={() => onNavigateChapter(Math.ceil(kn / 10), kn)}
                    className="focus-ring shrink-0 cursor-pointer rounded-md border border-[var(--glass-border)] px-1.5 py-0.5 text-[10px] hover:bg-[var(--surface-hover)]"
                  >
                    #{kn}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Connected Stars — collapsible for cleaner mobile hierarchy */}
        {connectedChapters.length > 0 && (
          <div className="mt-2 border-t border-[var(--glass-border)] pt-1.5">
            <button
              type="button"
              onClick={() => setLinksOpen((v) => !v)}
              aria-expanded={linksOpen}
              className="focus-ring flex min-h-9 w-full cursor-pointer items-center justify-between rounded-lg px-1 text-[11px] opacity-80 hover:bg-[var(--surface-hover)]"
            >
              <span className="flex items-center gap-1.5">
                <Navigation className="h-3 w-3" aria-hidden="true" />
                <span className="font-tamil">தொடர்புடைய அதிகாரங்கள்</span>
                <span>· Related stars</span>
              </span>
              <span className="flex items-center gap-1">
                {trailCount > 1 && <span>Journey: {trailCount}</span>}
                {linksOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
            </button>
            {linksOpen && (
              <div className="thin-scroll mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
                {connectedChapters.map((cc) => (
                  <button
                    key={cc.id}
                    type="button"
                    onClick={() => onNavigateChapter(cc.id)}
                    title={`${cc.english} (#${cc.id})`}
                    className="focus-ring flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)] px-3 py-1.5 text-xs transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: palette.paal[cc.paalKey] }}
                      aria-hidden="true"
                    />
                    <span className="font-tamil font-medium">{cc.tamil}</span>
                    {cc.sharedConcepts[0] && (
                      <span className="font-tamil opacity-65">({cc.sharedConcepts[0]})</span>
                    )}
                  </button>
                ))}
              </div>
            )}
            {trailCount >= 2 && (onPlayJourney || onCopyJourneyLink || onExportPostcard) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {onPlayJourney && (
                  <button
                    type="button"
                    onClick={onPlayJourney}
                    className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-inner)] px-2.5 text-[11px] font-semibold hover:bg-[var(--surface-hover)]"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>Play Reel ({trailCount})</span>
                  </button>
                )}
                {onCopyJourneyLink && (
                  <button
                    type="button"
                    onClick={onCopyJourneyLink}
                    className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-inner)] px-2.5 text-[11px] font-medium hover:bg-[var(--surface-hover)]"
                  >
                    <Share2 className="h-3 w-3" aria-hidden="true" />
                    <span>Copy Link</span>
                  </button>
                )}
                {onExportPostcard && (
                  <>
                    <button
                      type="button"
                      onClick={() => onExportPostcard("svg")}
                      className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-inner)] px-2.5 text-[11px] font-medium hover:bg-[var(--surface-hover)]"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>SVG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportPostcard("png")}
                      className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-inner)] px-2.5 text-[11px] font-medium hover:bg-[var(--surface-hover)]"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>PNG</span>
                    </button>
                  </>
                )}
                {journeyNotice && (
                  <span className="text-[11px] font-medium text-[var(--warning-text)]">
                    {journeyNotice}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {speechNotice && (
          <p className="mt-2 rounded-lg bg-[var(--surface-hover)] px-2.5 py-1 text-[11px] opacity-85">
            {speechNotice}
          </p>
        )}
      </div>

      {/* Kurals scrollable list */}
      <div ref={listRef} className="thin-scroll flex-1 space-y-3 overflow-y-auto px-4 py-3.5 pb-6">
        {loading && (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl bg-[var(--surface-hover)]"
              />
            ))}
          </div>
        )}

        {error && (
          <div className="flex flex-col items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="focus-ring flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-current px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-hover)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry loading</span>
            </button>
          </div>
        )}

        {!loading &&
          !error &&
          detail?.kurals.map((k) => {
            const isHighlighted = highlightKural === k.n;
            const isSpeaking = speakingKural === k.n;
            const sharedStems = compareAll ? getSharedUraiStems(k.u) : null;
            return (
              <article
                key={k.n}
                data-kural={k.n}
                className={`rounded-2xl border p-3.5 transition-colors ${
                  isHighlighted
                    ? "border-[var(--accent)] bg-[var(--surface-hover)] ring-1 ring-[var(--accent)]"
                    : "border-[var(--glass-border)] bg-[var(--surface-inner)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectKural(k.n)}
                      aria-pressed={isHighlighted}
                      className="focus-ring min-h-10 cursor-pointer rounded-lg px-1.5 text-left text-xs font-semibold opacity-80 hover:opacity-100"
                    >
                      குறள் #{k.n}
                    </button>
                    {k.seer && k.seer[0] === 5 && (
                      <span className="rounded-md border border-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning-text)]">
                        5+3 sandhi
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleToggleSpeech(e, k.n, k.l1, k.l2)}
                    aria-label={
                      isSpeaking
                        ? `Stop reciting Kural ${k.n}`
                        : `Recite Kural ${k.n} in Tamil`
                    }
                    className={`focus-ring flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors hover:bg-[var(--surface-hover)] ${
                      isSpeaking ? "text-[var(--warning-text)]" : "opacity-80"
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Traditional 4 + 3 Seer two-line Tamil couplet with clickable concordance portals */}
                <div className="font-tamil mt-2 space-y-1 text-[15px] font-semibold leading-relaxed sm:text-base">
                  {[k.l1, k.l2].map((line, lineIdx) => (
                    <p key={lineIdx} className="flex flex-wrap gap-x-1.5 gap-y-0.5">
                      {line.split(/\s+/).map((seer, idx) => {
                        const isBeat =
                          reciting &&
                          isHighlighted &&
                          activeSeer?.line === lineIdx &&
                          activeSeer?.index === idx;
                        const termKey = resolveTermKey(seer);
                        if (!termKey) {
                          return (
                            <span
                              key={idx}
                              className={
                                isBeat
                                  ? "rounded bg-[var(--accent)] px-0.5 text-[var(--on-accent)] transition-colors"
                                  : undefined
                              }
                            >
                              {seer}
                            </span>
                          );
                        }
                        const termIdx = activeTerms.indexOf(termKey);
                        const meta = getTermMeta(termKey);
                        const tooltip = meta
                          ? `${termKey}: ${meta.chapterCount} chapters · ${meta.kuralCount} kurals (${meta.basis}) — click to trace rays`
                          : undefined;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onToggleTerm(termKey)}
                            aria-pressed={termIdx !== -1}
                            title={tooltip}
                            className={`focus-ring -mx-0.5 cursor-pointer rounded px-0.5 py-0.5 transition-colors ${
                              isBeat || termIdx === 0
                                ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]"
                                : termIdx === 1
                                  ? "bg-[var(--surface-hover)] font-bold ring-2 ring-[var(--ring)]"
                                  : "underline decoration-dotted decoration-[var(--glass-border)] underline-offset-4 hover:bg-[var(--surface-hover)] hover:decoration-[var(--accent)]"
                            }`}
                          >
                            {seer}
                          </button>
                        );
                      })}
                    </p>
                  ))}
                </div>

                {/* Transliteration */}
                <p className="mt-1.5 text-[11px] italic opacity-65">{k.tr}</p>

                {/* Active Tamil Commentary or Aligned 3-Scholar Wording Spread Ribbon */}
                {compareAll ? (
                  <div className="mt-2.5 space-y-1.5">
                    {typeof k.spread === "number" && (
                      <div className="flex items-center justify-between gap-2 px-0.5 text-[10px] opacity-75">
                        <span>Wording spread</span>
                        <div className="flex items-center gap-1.5">
                          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--surface-hover)]">
                            <span
                              className="block h-full rounded-full"
                              style={{
                                width: `${Math.round(k.spread * 100)}%`,
                                background: "linear-gradient(90deg, #14b8a6, #f59e0b)",
                              }}
                            />
                          </span>
                          <span className="tabular-nums font-semibold">
                            {Math.round(k.spread * 100)}%
                          </span>
                        </div>
                      </div>
                    )}
                    {COMMENTATORS.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border-l-2 bg-[var(--surface-inner)] p-2.5"
                        style={{ borderLeftColor: c.barVar }}
                      >
                        <div className="font-tamil mb-0.5 text-[11px] font-semibold opacity-75">
                          {c.full}
                        </div>
                        <p className="font-tamil text-[13px] leading-relaxed">
                          {k.u[c.id].split(/\s+/).map((tok, tIdx) => {
                            const isShared = sharedStems?.has(stem3(tok)) ?? false;
                            return (
                              <span
                                key={tIdx}
                                className={
                                  isShared
                                    ? "underline decoration-[var(--glass-border)] underline-offset-2"
                                    : "rounded px-0.5 bg-[var(--surface-hover)]"
                                }
                              >
                                {tok}{" "}
                              </span>
                            );
                          })}
                        </p>
                      </div>
                    ))}
                    <p className="px-0.5 text-[10px] opacity-60">
                      Underlined = shared stems across 2+ scholars · Tinted = scholar-unique wording
                    </p>
                  </div>
                ) : (
                  <div className="mt-2.5 rounded-xl bg-[var(--surface-inner)] p-2.5">
                    <p className="font-tamil text-[13px] leading-relaxed">
                      {k.u[commentator]}
                    </p>
                  </div>
                )}

                {/* English translation */}
                <p className="mt-2 text-xs leading-relaxed opacity-80">
                  {k.en}
                </p>
              </article>
            );
          })}
      </div>
    </aside>
  );
}
