"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Pause, Play, X } from "lucide-react";
import type { AthikaramNode, ChapterDetail, JourneyStop, KuralDetail, ThemeId } from "@/types/universe";
import { THEMES } from "@/lib/themes";
import { dataUrl } from "@/lib/paths";

interface JourneyOverlayProps {
  stops: JourneyStop[];
  stepIndex: number;
  paused: boolean;
  nodes: AthikaramNode[];
  theme: ThemeId;
  onPrev: () => void;
  onNext: () => void;
  onTogglePause: () => void;
  onOpenChapter: (chapterId: number, kuralNumber?: number) => void;
  onExit: () => void;
}

const reelChapterCache = new Map<number, ChapterDetail>();

export default function JourneyOverlay({
  stops,
  stepIndex,
  paused,
  nodes,
  theme,
  onPrev,
  onNext,
  onTogglePause,
  onOpenChapter,
  onExit,
}: JourneyOverlayProps) {
  const stop = stops[stepIndex];
  const node = stop ? nodes.find((n) => n.id === stop.c) ?? null : null;
  const [kural, setKural] = useState<KuralDetail | null>(null);

  useEffect(() => {
    if (!stop) {
      setKural(null);
      return;
    }
    const targetK = stop.k ?? (stop.c - 1) * 10 + 1;
    const pick = (detail: ChapterDetail) =>
      detail.kurals.find((x) => x.n === targetK) ?? detail.kurals[0] ?? null;

    const cached = reelChapterCache.get(stop.c);
    if (cached) {
      setKural(pick(cached));
      return;
    }
    let cancelled = false;
    fetch(dataUrl(`/data/kurals/${stop.c}.json`))
      .then((res) => (res.ok ? (res.json() as Promise<ChapterDetail>) : null))
      .then((detail) => {
        if (!detail) return;
        reelChapterCache.set(stop.c, detail);
        if (!cancelled) setKural(pick(detail));
      })
      .catch(() => {
        if (!cancelled) setKural(null);
      });
    return () => {
      cancelled = true;
    };
  }, [stop]);

  if (!stop || !node) return null;

  const palette = THEMES[theme];
  const accent = palette.paal[node.paalKey];
  const onAccent = palette.onPaal[node.paalKey];

  return (
    <section
      aria-label="Constellation journey playback"
      className="glass-panel-strong fixed inset-x-3 bottom-4 z-30 mx-auto max-w-2xl rounded-3xl p-4 pb-safe"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span
              className="font-tamil rounded-full px-2.5 py-0.5"
              style={{ backgroundColor: accent, color: onAccent }}
            >
              {node.paal}
            </span>
            <span className="opacity-75">
              Stop {stepIndex + 1} / {stops.length}
            </span>
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <span className="font-tamil font-bold">
              {node.tamil} (#{node.id})
            </span>
          </div>
          {kural ? (
            <>
              <div className="font-tamil space-y-0.5 text-sm font-semibold leading-snug sm:text-base">
                <p className="flex flex-wrap gap-x-2">
                  {kural.l1.split(/\s+/).map((w, i) => (
                    <span key={i}>{w}</span>
                  ))}
                </p>
                <p className="flex flex-wrap gap-x-2">
                  {kural.l2.split(/\s+/).map((w, i) => (
                    <span key={i}>{w}</span>
                  ))}
                </p>
              </div>
              <p className="text-xs opacity-75">{kural.en}</p>
            </>
          ) : (
            <p className="text-xs opacity-75">{node.english}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onExit}
          aria-label="Exit journey playback"
          className="focus-ring flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-[var(--surface-hover)]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--glass-border)] pt-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous journey stop"
            className="focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[var(--glass-border)] hover:bg-[var(--surface-hover)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-pressed={paused}
            className="focus-ring flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next journey stop"
            className="focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[var(--glass-border)] hover:bg-[var(--surface-hover)]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenChapter(stop.c, kural?.n ?? stop.k)}
          className="focus-ring flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--glass-border)] px-3 text-xs font-medium hover:bg-[var(--surface-hover)]"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open Chapter</span>
        </button>
      </div>
    </section>
  );
}
