"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Square, Table2, Volume2 } from "lucide-react";
import type {
  AthikaramNode,
  ChapterDetail,
  ProsodyFilter,
  ProsodyIndex,
  ThemeId,
} from "@/types/universe";
import { THEMES } from "@/lib/themes";
import {
  computeChapterProsodyStats,
  decodeProsodyEntry,
  matchesProsodyFilter,
  prosodyBadges,
} from "@/lib/prosody";
import { dataUrl } from "@/lib/paths";
import { speakTamil, stopTamilSpeech } from "@/lib/speech";

interface AcousticLoomProps {
  nodes: AthikaramNode[];
  prosody: ProsodyIndex | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  activeFilter: ProsodyFilter;
  selectedId: number | null;
  hoveredId: number | null;
  theme: ThemeId;
  reducedMotion: boolean;
  onChangeFilter: (f: ProsodyFilter) => void;
  onSelectKural: (chapterId: number, kuralNumber: number) => void;
  onHoverNode: (id: number | null) => void;
}

const CANVAS_W = 1064;
const CANVAS_H = 122;
const PAD_X = 16;
const PAD_Y = 12;
const CELL_W = (CANVAS_W - PAD_X * 2) / 133;
const CELL_H = (CANVAS_H - PAD_Y * 2) / 10;

const FILTERS: Array<{ id: ProsodyFilter; label: string }> = [
  { id: "all", label: "All (1,330)" },
  { id: "edugai", label: "Edugai (786)" },
  { id: "monai", label: "Monai (112)" },
  { id: "dual", label: "Dual" },
  { id: "repeat", label: "Repeat (8)" },
  { id: "sandhi53", label: "5+3 (3)" },
  { id: "iyaibu", label: "Iyaibu (95)" },
];

const kuralMicroCache = new Map<number, ChapterDetail>();

export default function AcousticLoom({
  nodes,
  prosody,
  loading,
  error,
  onRetry,
  activeFilter,
  selectedId,
  hoveredId,
  theme,
  reducedMotion,
  onChangeFilter,
  onSelectKural,
  onHoverNode,
}: AcousticLoomProps) {
  const palette = THEMES[theme];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [cursorKural, setCursorKural] = useState<number>(selectedId ? (selectedId - 1) * 10 + 1 : 1);
  const [microWords, setMicroWords] = useState<{ n: number; w1: string; w2: string; l1: string; l2: string } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [streaksOpen, setStreaksOpen] = useState(false);

  useEffect(() => {
    if (selectedId == null) return;
    setCursorKural((prev) => (Math.ceil(prev / 10) === selectedId ? prev : (selectedId - 1) * 10 + 1));
  }, [selectedId]);

  useEffect(() => () => stopTamilSpeech(), []);

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const stats = useMemo(
    () => (prosody ? computeChapterProsodyStats(prosody) : []),
    [prosody]
  );

  const iyalBounds = useMemo(() => {
    const bounds: number[] = [];
    const sorted = [...nodes].sort((a, b) => a.id - b.id);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].iyal !== sorted[i - 1].iyal || sorted[i].paalKey !== sorted[i - 1].paalKey) {
        bounds.push(sorted[i].id);
      }
    }
    return bounds;
  }, [nodes]);

  const activeDecoded = useMemo(() => {
    if (!prosody) return null;
    const entry = prosody.k[cursorKural - 1];
    return entry ? decodeProsodyEntry(entry, cursorKural - 1) : null;
  }, [prosody, cursorKural]);

  // Lazily fetch cached chapter JSON solely to inspect opening words in hover microscope
  useEffect(() => {
    const cid = Math.ceil(cursorKural / 10);
    const pick = (detail: ChapterDetail) => {
      const k = detail.kurals.find((x) => x.n === cursorKural) ?? detail.kurals[0];
      if (!k) return null;
      const w1 = k.l1.trim().split(/\s+/)[0] ?? "";
      const w2 = k.l2.trim().split(/\s+/)[0] ?? "";
      return { n: k.n, w1, w2, l1: k.l1, l2: k.l2 };
    };
    const cached = kuralMicroCache.get(cid);
    if (cached) {
      setMicroWords(pick(cached));
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch(dataUrl(`/data/kurals/${cid}.json`))
        .then((res) => (res.ok ? (res.json() as Promise<ChapterDetail>) : null))
        .then((detail) => {
          if (!detail) return;
          kuralMicroCache.set(cid, detail);
          if (!cancelled) setMicroWords(pick(detail));
        })
        .catch(() => {
          if (!cancelled) setMicroWords(null);
        });
    }, 110);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cursorKural]);

  // Draw crisp HiDPI 133x10 sound-weave glyph matrix
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !prosody) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CANVAS_W * dpr);
    canvas.height = Math.round(CANVAS_H * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    const gridColor = palette.isLight ? "rgba(15,23,42,0.12)" : "rgba(148,163,184,0.14)";
    const accent = palette.isLight ? "#92400e" : "#fbbf24";
    const fg = palette.isLight ? "#0f172a" : "#f1f5f9";
    const sky = palette.isLight ? "#0284c7" : "#38bdf8";

    // Subtle 13-Iyal vertical boundaries
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (const cid of iyalBounds) {
      const x = PAD_X + (cid - 1) * CELL_W;
      ctx.beginPath();
      ctx.moveTo(x, PAD_Y - 4);
      ctx.lineTo(x, CANVAS_H - PAD_Y + 4);
      ctx.stroke();
    }

    const activeCh = hoveredId ?? selectedId;

    for (let i = 0; i < prosody.k.length && i < 1330; i++) {
      const d = decodeProsodyEntry(prosody.k[i], i);
      const node = nodeById.get(d.chapterId);
      const paalCol = node ? palette.paal[node.paalKey] : palette.paal.aram;
      const matches = matchesProsodyFilter(d, activeFilter);
      const isCursor = d.kuralNumber === cursorKural;
      const isActiveCh = activeCh === d.chapterId;

      const cx = PAD_X + (d.chapterId - 1) * CELL_W + CELL_W / 2;
      const cy = PAD_Y + d.slot * CELL_H + CELL_H / 2;
      const lenAlpha = 0.45 + Math.max(0, Math.min(1, (d.graphemeLen - 23) / 16)) * 0.55;

      if (isActiveCh && !isCursor) {
        ctx.fillStyle = palette.isLight ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.06)";
        ctx.fillRect(cx - CELL_W / 2, cy - CELL_H / 2, CELL_W, CELL_H);
      }

      ctx.globalAlpha = matches ? lenAlpha : 0.14;

      if (!d.edugaiBase && !d.monaiBase && !d.repeat && !d.sandhi53 && !d.iyaibu) {
        ctx.fillStyle = palette.isLight ? "#64748b" : "#94a3b8";
        ctx.globalAlpha = matches ? 0.25 : 0.08;
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
        continue;
      }

      // Vertical stem = Edugai (thicker when exact 2nd grapheme)
      if (d.edugaiBase) {
        ctx.strokeStyle = paalCol;
        ctx.lineWidth = d.edugaiExact ? 1.85 : 1.05;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 3.6);
        ctx.lineTo(cx, cy + 3.6);
        ctx.stroke();
      }

      // Top crossbar = Monai (head rhyme)
      if (d.monaiBase) {
        ctx.strokeStyle = d.monaiExact ? fg : sky;
        ctx.lineWidth = d.monaiExact ? 1.7 : 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - 2.9, cy - 3.2);
        ctx.lineTo(cx + 2.9, cy - 3.2);
        ctx.stroke();
      }

      // Small bottom dot = Iyaibu end rhyme
      if (d.iyaibu) {
        ctx.fillStyle = sky;
        ctx.beginPath();
        ctx.arc(cx, cy + 3.6, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nested diamond = identical first word repeated
      if (d.repeat) {
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 3.2);
        ctx.lineTo(cx + 2.8, cy);
        ctx.lineTo(cx, cy + 3.2);
        ctx.lineTo(cx - 2.8, cy);
        ctx.closePath();
        ctx.fill();
      }

      // Amber notch = 5+3 sandhi meter outlier (#70, #400, #1176)
      if (d.sandhi53) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 3.4, cy - 4.1, 6.8, 8.2);
      }
    }

    // Active cursor box
    ctx.globalAlpha = 1;
    const ccx = PAD_X + (Math.ceil(cursorKural / 10) - 1) * CELL_W;
    const ccy = PAD_Y + ((cursorKural - 1) % 10) * CELL_H;
    ctx.strokeStyle = fg;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(ccx, ccy, CELL_W, CELL_H);
  }, [prosody, palette, iyalBounds, activeFilter, cursorKural, selectedId, hoveredId]);

  const kuralFromPointer = useCallback((clientX: number, clientY: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return 1;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H;
    const col = Math.max(0, Math.min(132, Math.floor((x - PAD_X) / CELL_W)));
    const row = Math.max(0, Math.min(9, Math.floor((y - PAD_Y) / CELL_H)));
    return col * 10 + row + 1;
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const ch = Math.ceil(cursorKural / 10);
    const slot = (cursorKural - 1) % 10;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = Math.min(133, ch + 1) * 10 - 9 + slot;
    else if (e.key === "ArrowLeft") next = Math.max(1, ch - 1) * 10 - 9 + slot;
    else if (e.key === "ArrowDown") next = (ch - 1) * 10 + Math.min(9, slot + 1) + 1;
    else if (e.key === "ArrowUp") next = (ch - 1) * 10 + Math.max(0, slot - 1) + 1;
    else if (e.key === "Home") next = 1;
    else if (e.key === "End") next = 1330;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectKural(ch, cursorKural);
      return;
    }
    if (next == null) return;
    e.preventDefault();
    setCursorKural(next);
    onHoverNode(Math.ceil(next / 10));
    if (scrollerRef.current && scrollerRef.current.scrollWidth > scrollerRef.current.clientWidth) {
      const targetLeft =
        ((PAD_X + (Math.ceil(next / 10) - 1) * CELL_W) / CANVAS_W) *
          scrollerRef.current.scrollWidth -
        scrollerRef.current.clientWidth / 2;
      scrollerRef.current.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  };

  const renderSplitWord = (word: string) => {
    if (!word) return null;
    if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
      const seg = new Intl.Segmenter("ta", { granularity: "grapheme" });
      const parts = [...seg.segment(word)].map((x) => x.segment);
      return (
        <>
          <span className={activeDecoded?.monaiBase ? "rounded bg-[var(--ring)]/25 px-0.5 font-bold" : ""}>
            {parts[0] ?? ""}
          </span>
          <span className={activeDecoded?.edugaiBase ? "rounded bg-[var(--accent)] px-0.5 font-bold text-[var(--on-accent)]" : ""}>
            {parts[1] ?? ""}
          </span>
          <span>{parts.slice(2).join("")}</span>
        </>
      );
    }
    return word;
  };

  const topStreaks = useMemo(() => {
    const sorted = [...stats].sort(
      (a, b) => b.edugaiCount - a.edugaiCount || b.dualCount - a.dualCount || a.chapterId - b.chapterId
    );
    return {
      top: sorted.slice(0, 5),
      low: [...stats].sort((a, b) => a.edugaiCount - b.edugaiCount || a.chapterId - b.chapterId).slice(0, 5),
    };
  }, [stats]);

  const curNode = nodeById.get(Math.ceil(cursorKural / 10));
  const badges = activeDecoded ? prosodyBadges(activeDecoded) : [];

  if (loading && !prosody) {
    return <div className="h-32 animate-pulse rounded-xl bg-[var(--surface-inner)]" aria-busy="true" />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs">
        <span>{error}</span>
        <button
          type="button"
          onClick={onRetry}
          className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg border border-current px-2.5 font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      {/* Filter chips + Streaks disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div role="group" aria-label="Prosody device filter" className="flex flex-wrap items-center gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={activeFilter === f.id}
              onClick={() => onChangeFilter(f.id)}
              className="focus-ring inline-flex min-h-9 cursor-pointer items-center whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2 text-[11px] font-medium hover:bg-[var(--surface-hover)] aria-[pressed=true]:border-[var(--accent)] aria-[pressed=true]:bg-[var(--accent)] aria-[pressed=true]:font-semibold aria-[pressed=true]:text-[var(--on-accent)] sm:min-h-8"
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-expanded={streaksOpen}
          onClick={() => setStreaksOpen((v) => !v)}
          className="focus-ring inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--surface-hover)] sm:min-h-8"
        >
          <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Streaks</span>
        </button>
      </div>

      {/* Stacked opening-word microscope + honest legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-tamil font-semibold">
            #{cursorKural} {curNode?.tamil}
          </span>
          {microWords && microWords.n === cursorKural && (
            <span className="font-tamil inline-flex items-center gap-1.5 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-inner)] px-2 py-0.5 leading-tight">
              <span>{renderSplitWord(microWords.w1)}</span>
              <span aria-hidden="true" className="opacity-45">/</span>
              <span>{renderSplitWord(microWords.w2)}</span>
              <button
                type="button"
                aria-label={speaking ? "Stop recitation" : `Listen to Kural ${cursorKural}`}
                onClick={() => {
                  if (speaking) {
                    stopTamilSpeech();
                    setSpeaking(false);
                    return;
                  }
                  setSpeaking(true);
                  const res = speakTamil(`${microWords.l1} ${microWords.l2}`, {
                    onEnd: () => setSpeaking(false),
                    onError: () => setSpeaking(false),
                  });
                  if (!res.ok) setSpeaking(false);
                }}
                className="focus-ring ml-0.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-[var(--surface-hover)]"
              >
                {speaking ? (
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            </span>
          )}
          <span className="truncate opacity-75">
            {badges.length > 0 ? badges.join(" · ") : "No head/end rhyme"} · {activeDecoded?.graphemeLen ?? 0} gr
          </span>
        </div>
        <span className="opacity-65">
          Stem=Edugai · Bar=Monai · Diamond=Echo · Box=5+3 (grapheme approx.)
        </span>
      </div>

      {/* HiDPI 133x10 Matrix */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Acoustic Loom 133 by 10 Kural prosody matrix"
        aria-valuemin={1}
        aria-valuemax={1330}
        aria-valuenow={cursorKural}
        aria-valuetext={`Kural ${cursorKural}, ${curNode?.tamil ?? ""}, ${badges.join(", ") || "no rhyme marker"}`}
        onKeyDown={handleKeyDown}
        className="focus-ring rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)]"
      >
        <div
          ref={scrollerRef}
          className="thin-scroll overflow-x-auto overflow-y-hidden"
          style={{
            WebkitMaskImage: "linear-gradient(90deg, transparent 0, #000 10px, #000 calc(100% - 10px), transparent 100%)",
            maskImage: "linear-gradient(90deg, transparent 0, #000 10px, #000 calc(100% - 10px), transparent 100%)",
          }}
        >
          <canvas
            ref={canvasRef}
            className="block h-[116px] w-full min-w-[780px] touch-pan-x cursor-crosshair sm:h-[122px]"
            aria-hidden="true"
            onPointerMove={(e) => {
              const kn = kuralFromPointer(e.clientX, e.clientY);
              setCursorKural(kn);
              onHoverNode(Math.ceil(kn / 10));
            }}
            onPointerLeave={() => onHoverNode(null)}
            onClick={(e) => {
              const kn = kuralFromPointer(e.clientX, e.clientY);
              setCursorKural(kn);
              onSelectKural(Math.ceil(kn / 10), kn);
            }}
          />
        </div>
      </div>

      {streaksOpen && (
        <div className="thin-scroll grid max-h-36 grid-cols-1 gap-2 overflow-auto rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)] p-2 text-[11px] sm:grid-cols-2">
          <table className="w-full border-collapse text-left">
            <caption className="mb-1 text-left font-semibold opacity-80">Highest Edugai streaks</caption>
            <tbody>
              {topStreaks.top.map((st) => {
                const n = nodeById.get(st.chapterId);
                return (
                  <tr key={st.chapterId} className="border-t border-[var(--glass-border)]">
                    <td className="py-1">
                      <button
                        type="button"
                        onClick={() => onSelectKural(st.chapterId, (st.chapterId - 1) * 10 + 1)}
                        className="focus-ring font-tamil cursor-pointer hover:underline"
                      >
                        #{st.chapterId} {n?.tamil}
                      </button>
                    </td>
                    <td className="py-1 text-right tabular-nums font-semibold">
                      {st.edugaiCount}/10 · {st.dualCount} dual
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <table className="w-full border-collapse text-left">
            <caption className="mb-1 text-left font-semibold opacity-80">Lowest Edugai chapters</caption>
            <tbody>
              {topStreaks.low.map((st) => {
                const n = nodeById.get(st.chapterId);
                return (
                  <tr key={st.chapterId} className="border-t border-[var(--glass-border)]">
                    <td className="py-1">
                      <button
                        type="button"
                        onClick={() => onSelectKural(st.chapterId, (st.chapterId - 1) * 10 + 1)}
                        className="focus-ring font-tamil cursor-pointer hover:underline"
                      >
                        #{st.chapterId} {n?.tamil}
                      </button>
                    </td>
                    <td className="py-1 text-right tabular-nums">
                      {st.edugaiCount}/10 · {st.monaiCount} monai
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
