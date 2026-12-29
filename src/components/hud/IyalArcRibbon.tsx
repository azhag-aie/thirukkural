"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Table2, X } from "lucide-react";
import type {
  AthikaramNode,
  ConceptLink,
  ConcordanceArc,
  LifeStage,
  PaalKey,
  RibbonLayer,
  ThemeId,
} from "@/types/universe";
import { THEMES } from "@/lib/themes";
import {
  buildConcordanceRibbonArcs,
  buildCrossPaalArcs,
  buildIyalSegments,
  computeHelixReshuffleArcs,
  computeOrphanInfo,
  deriveSamePaalConceptArcs,
  summarizeRibbonNode,
  type RibbonArc,
} from "@/lib/canonical-ribbon";

interface IyalArcRibbonProps {
  nodes: AthikaramNode[];
  conceptLinks: ConceptLink[];
  lifeStages: LifeStage[];
  concordanceArcs: ConcordanceArc[];
  activeTerms: string[];
  selectedId: number | null;
  hoveredId: number | null;
  activeLayer: RibbonLayer;
  activeIyalKey: string | null;
  theme: ThemeId;
  reducedMotion: boolean;
  onChangeLayer: (layer: RibbonLayer) => void;
  onToggleIyal: (iyalKey: string | null) => void;
  onSelectNode: (id: number) => void;
  onHoverNode: (id: number | null) => void;
  onQuickTerm?: (term: string) => void;
  onClose: () => void;
  embedded?: boolean;
}

const VIEW_W = 1064;
const VIEW_H = 132;
const PAD_X = 16;
const PLOT_W = VIEW_W - PAD_X * 2;
const SPINE_Y = 78;
const IDLE_CROSS_CAP = 80;

const LAYER_ITEMS: Array<{ id: RibbonLayer; label: string; shortLabel: string }> = [
  { id: "cross", label: "Cross-Paal (190)", shortLabel: "Cross" },
  { id: "same", label: "Same-Paal (120)", shortLabel: "Same" },
  { id: "orphans", label: "Orphans (77)", shortLabel: "Orphans" },
  { id: "helix", label: "Helix Shift", shortLabel: "Helix" },
  { id: "concordance", label: "Concordance", shortLabel: "Words" },
];

function chapterX(id: number): number {
  return PAD_X + ((id - 1) / 132) * PLOT_W;
}

function arcPath(a: number, b: number, maxLift: number, scale: number): string {
  const x1 = chapterX(a);
  const x2 = chapterX(b);
  const dist = Math.abs(b - a);
  const midX = (x1 + x2) / 2;
  const lift = Math.max(8, Math.min(maxLift, dist * scale));
  return `M ${x1.toFixed(1)} ${SPINE_Y} Q ${midX.toFixed(1)} ${(SPINE_Y - lift).toFixed(1)} ${x2.toFixed(1)} ${SPINE_Y}`;
}

export default function IyalArcRibbon({
  nodes,
  conceptLinks,
  lifeStages,
  concordanceArcs,
  activeTerms,
  selectedId,
  hoveredId,
  activeLayer,
  activeIyalKey,
  theme,
  reducedMotion,
  onChangeLayer,
  onToggleIyal,
  onSelectNode,
  onHoverNode,
  onQuickTerm,
  onClose,
  embedded = false,
}: IyalArcRibbonProps) {
  const palette = THEMES[theme];
  const [cursorId, setCursorId] = useState<number>(selectedId ?? 1);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [hasFocusGroup, setHasFocusGroup] = useState(true);
  const [activeToolIdx, setActiveToolIdx] = useState(0);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const scrubRafRef = useRef<number | null>(null);
  const pendingIdRef = useRef<number | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const draggedRef = useRef(false);

  useEffect(() => {
    setHasFocusGroup("focusGroup" in HTMLElement.prototype);
  }, []);

  useEffect(() => {
    if (selectedId != null) setCursorId(selectedId);
  }, [selectedId]);

  useEffect(() => {
    return () => {
      if (scrubRafRef.current != null) window.cancelAnimationFrame(scrubRafRef.current);
    };
  }, []);

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const { degreeById, orphanIds, orphanCountByPaal } = useMemo(
    () => computeOrphanInfo(nodes, conceptLinks),
    [nodes, conceptLinks]
  );

  const segments = useMemo(
    () => buildIyalSegments(nodes, orphanIds),
    [nodes, orphanIds]
  );

  const crossArcs = useMemo(() => buildCrossPaalArcs(conceptLinks), [conceptLinks]);
  const sameArcs = useMemo(() => deriveSamePaalConceptArcs(nodes, 120), [nodes]);
  const { arcs: helixArcs, helixRankById, maxShift } = useMemo(
    () => computeHelixReshuffleArcs(nodes, lifeStages),
    [nodes, lifeStages]
  );
  const concArcs = useMemo(
    () => buildConcordanceRibbonArcs(concordanceArcs),
    [concordanceArcs]
  );

  const focusId = hoveredId ?? selectedId ?? null;
  const readoutNode = nodeById.get(hoveredId ?? selectedId ?? cursorId) ?? nodes[0];
  const activeSeg = segments.find((s) => s.key === activeIyalKey) ?? null;

  const visibleArcs = useMemo<RibbonArc[]>(() => {
    if (activeLayer === "orphans") return [];
    if (activeLayer === "concordance") return concArcs;
    if (activeLayer === "same") {
      if (focusId != null) {
        return sameArcs.filter((a) => a.source === focusId || a.target === focusId || a.isKadal);
      }
      return sameArcs.slice(0, 76);
    }
    if (activeLayer === "helix") {
      if (focusId != null) {
        return helixArcs.filter((a) => a.source === focusId || a.target === focusId);
      }
      return helixArcs.filter((_, i) => i % 2 === 0).slice(0, 66);
    }
    // Cross-Paal: calm top-80 idle; elevate ALL touching focus node on hover/selection
    if (focusId != null) {
      const touching = crossArcs.filter((a) => a.source === focusId || a.target === focusId);
      if (touching.length > 0) return touching;
      return crossArcs.slice(0, 28);
    }
    return crossArcs.slice(0, IDLE_CROSS_CAP);
  }, [activeLayer, concArcs, focusId, sameArcs, helixArcs, crossArcs]);

  const kadalSameCount = useMemo(
    () => sameArcs.filter((a) => a.isKadal).length,
    [sameArcs]
  );

  const activeIyalSet = useMemo(
    () => (activeSeg ? new Set(activeSeg.chapterIds) : null),
    [activeSeg]
  );

  const chapterFromClientX = useCallback((clientX: number): number => {
    const svg = svgRef.current;
    if (!svg) return 1;
    const rect = svg.getBoundingClientRect();
    const xSvg = ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W;
    const ratio = Math.max(0, Math.min(1, (xSvg - PAD_X) / PLOT_W));
    return Math.max(1, Math.min(133, Math.round(ratio * 132) + 1));
  }, []);

  const scheduleHover = useCallback(
    (id: number | null) => {
      pendingIdRef.current = id;
      if (scrubRafRef.current != null) return;
      scrubRafRef.current = window.requestAnimationFrame(() => {
        scrubRafRef.current = null;
        const next = pendingIdRef.current;
        if (next != null) setCursorId(next);
        onHoverNode(next);
      });
    },
    [onHoverNode]
  );

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragStartXRef.current = e.clientX;
    draggedRef.current = false;
    setScrubbing(true);
    const id = chapterFromClientX(e.clientX);
    setCursorId(id);
    scheduleHover(id);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const id = chapterFromClientX(e.clientX);
    if (dragStartXRef.current != null && Math.abs(e.clientX - dragStartXRef.current) > 4) {
      draggedRef.current = true;
    }
    setCursorId(id);
    scheduleHover(id);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStartXRef.current == null) return;
    const id = chapterFromClientX(e.clientX);
    dragStartXRef.current = null;
    setScrubbing(false);
    setCursorId(id);
    onSelectNode(id);
  };

  const handleSvgPointerLeave = () => {
    dragStartXRef.current = null;
    setScrubbing(false);
    if (!draggedRef.current) scheduleHover(null);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = Math.min(133, cursorId + 1);
    else if (e.key === "ArrowLeft") next = Math.max(1, cursorId - 1);
    else if (e.key === "PageUp") next = Math.min(133, cursorId + 10);
    else if (e.key === "PageDown") next = Math.max(1, cursorId - 10);
    else if (e.key === "Home") next = 1;
    else if (e.key === "End") next = 133;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectNode(cursorId);
      return;
    }
    if (next == null) return;
    e.preventDefault();
    setCursorId(next);
    onHoverNode(next);
    if (scrollerRef.current && scrollerRef.current.scrollWidth > scrollerRef.current.clientWidth) {
      const targetLeft =
        (chapterX(next) / VIEW_W) * scrollerRef.current.scrollWidth -
        scrollerRef.current.clientWidth / 2;
      scrollerRef.current.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  };

  // Fallback roving-tabindex navigation when native focusgroup is unsupported
  const handleToolbarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (hasFocusGroup || !toolbarRef.current) return;
    const buttons = [...toolbarRef.current.querySelectorAll<HTMLButtonElement>("button")];
    if (buttons.length === 0) return;
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current === -1) return;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (current + 1) % buttons.length;
    else if (e.key === "ArrowLeft") nextIdx = (current - 1 + buttons.length) % buttons.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = buttons.length - 1;
    if (nextIdx == null) return;
    e.preventDefault();
    setActiveToolIdx(nextIdx);
    buttons[nextIdx].focus();
  };

  const getTabIdx = (idx: number) => (hasFocusGroup ? undefined : activeToolIdx === idx ? 0 : -1);

  const summaryText = readoutNode
    ? summarizeRibbonNode(readoutNode, degreeById, helixRankById, activeLayer)
    : "";

  const layerCaption =
    activeLayer === "cross"
      ? `${crossArcs.length} cross-Paal links · ${orphanIds.size} chapters unlinked · solid`
      : activeLayer === "same"
        ? `${sameArcs.length} same-Paal bridges recovered (${kadalSameCount} கடல்) · dashed`
        : activeLayer === "orphans"
          ? `${orphanIds.size}/133 zero-link chapters (Aram ${orphanCountByPaal.aram}, Porul ${orphanCountByPaal.porul}, Inbam ${orphanCountByPaal.inbam}) · hollow ticks`
          : activeLayer === "helix"
            ? `Canonical order → LIFE_STAGES rank · max shift #${maxShift.id} (${maxShift.delta > 0 ? "+" : ""}${maxShift.delta}) · dotted`
            : activeTerms.length > 0
              ? `${concArcs.length} concordance jumps for ${activeTerms.join(" × ")}`
              : "No active word filter";

  const secHex = palette.isLight ? "#0284c7" : "#38bdf8";
  const bothHex = palette.isLight ? "#b45309" : "#fbbf24";
  const hingeColor = palette.isLight ? "#92400e" : "#fbbf24";
  const fgColor = palette.isLight ? "#0f172a" : "#f1f5f9";
  const mutedStroke = palette.isLight ? "#475569" : "#94a3b8";

  const arcColorFor = (arc: RibbonArc): string => {
    if (arc.kind === "same" && arc.isKadal) return secHex;
    if (arc.kind === "concordance") {
      if (arc.concordanceKind === "both") return bothHex;
      if (arc.concordanceKind === "secondary") return secHex;
    }
    const srcNode = nodeById.get(arc.source);
    return srcNode ? palette.paal[srcNode.paalKey] : palette.paal.aram;
  };

  const arcBaseOpacity = (arc: RibbonArc): number => {
    if (focusId != null) {
      const touches = arc.source === focusId || arc.target === focusId;
      if (touches) return 0.92;
      if (arc.isKadal) return 0.65;
      return 0.12;
    }
    if (arc.kind === "concordance") return 0.72;
    if (arc.kind === "same") return arc.isKadal ? 0.85 : 0.24;
    if (arc.kind === "helix") return 0.22;
    return palette.isLight ? 0.24 : 0.2;
  };

  const paalBrackets: Array<{ key: PaalKey; start: number; end: number; label: string }> = [
    { key: "aram", start: 1, end: 38, label: "அறத்துப்பால் (1–38)" },
    { key: "porul", start: 39, end: 108, label: "பொருட்பால் (39–108)" },
    { key: "inbam", start: 109, end: 133, label: "இன்பத்துப்பால் · காமத்துப்பால் (109–133)" },
  ];

  const transitionCls = reducedMotion ? "" : "motion-safe:transition-[opacity,stroke-width] motion-safe:duration-150";

  const Wrapper = embedded ? "div" : "section";
  return (
    <Wrapper
      aria-label={embedded ? undefined : "Canonical 1 to 133 Iyal arc ribbon"}
      className={
        embedded
          ? "flex w-full flex-col gap-1.5 text-xs"
          : "glass-panel-strong pointer-events-auto flex w-full max-w-5xl flex-col gap-1.5 rounded-2xl px-3 py-2 text-xs sm:px-4"
      }
    >
      {/* Top toolbar row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label="Canonical ribbon layer"
          onKeyDown={handleToolbarKeyDown}
          onFocusCapture={(e) => {
            if (hasFocusGroup || !toolbarRef.current) return;
            if (!(e.target instanceof HTMLButtonElement)) return;
            const btns = [...toolbarRef.current.querySelectorAll<HTMLButtonElement>("button")];
            const idx = btns.indexOf(e.target);
            if (idx !== -1) setActiveToolIdx(idx);
          }}
          className="flex flex-wrap items-center gap-1"
          {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}
        >
          <div role="group" aria-label="Ribbon overlays" className="flex flex-wrap items-center gap-1">
            {LAYER_ITEMS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                tabIndex={getTabIdx(idx)}
                aria-pressed={activeLayer === item.id}
                onClick={() => onChangeLayer(item.id)}
                className="focus-ring inline-flex min-h-9 cursor-pointer items-center whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--surface-hover)] aria-[pressed=true]:border-[var(--accent)] aria-[pressed=true]:bg-[var(--accent)] aria-[pressed=true]:font-semibold aria-[pressed=true]:text-[var(--on-accent)] sm:min-h-8"
              >
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            ))}
          </div>

          <span
            role="separator"
            aria-orientation="vertical"
            className="mx-0.5 hidden h-5 w-px border-l border-[var(--glass-border)] sm:inline-block"
          />

          <button
            type="button"
            tabIndex={getTabIdx(LAYER_ITEMS.length)}
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((v) => !v)}
            className="focus-ring inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--surface-hover)] aria-[expanded=true]:bg-[var(--surface-hover)] sm:min-h-8"
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>13 Iyals</span>
          </button>

          {activeSeg && (
            <button
              type="button"
              tabIndex={getTabIdx(LAYER_ITEMS.length + 1)}
              onClick={() => onToggleIyal(null)}
              className="focus-ring font-tamil inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--accent)] bg-[var(--surface-inner)] px-2 text-[11px] font-semibold hover:bg-[var(--surface-hover)] sm:min-h-8"
            >
              <span>{activeSeg.iyal}</span>
              <X className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>

        {!embedded && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close canonical Iyal arc ribbon"
            className="focus-ring flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--glass-border)] hover:bg-[var(--surface-hover)] sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Live readout & legend line */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]">
        <p role="status" aria-live="polite" className="font-tamil min-w-0 truncate font-medium">
          {summaryText}
        </p>
        <p className="min-w-0 truncate opacity-70">{layerCaption}</p>
      </div>

      {/* Concordance empty helper */}
      {activeLayer === "concordance" && concArcs.length === 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)] px-3 py-1.5 text-[11px]">
          <span>Click any Tamil word inside a chapter to plot leaps across 1–133</span>
          {onQuickTerm && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onQuickTerm("அன்பு")}
                className="focus-ring font-tamil cursor-pointer rounded-lg border border-[var(--glass-border)] px-2 py-0.5 font-semibold hover:bg-[var(--surface-hover)]"
              >
                Try: அன்பு
              </button>
              <button
                type="button"
                onClick={() => onQuickTerm("கடல்")}
                className="focus-ring font-tamil cursor-pointer rounded-lg border border-[var(--glass-border)] px-2 py-0.5 font-semibold hover:bg-[var(--surface-hover)]"
              >
                Try: கடல்
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main SVG Ribbon — focus ring sits on unmasked parent outside horizontal scroller */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Canonical chapter scrubber, 1 to 133"
        aria-valuemin={1}
        aria-valuemax={133}
        aria-valuenow={cursorId}
        aria-valuetext={summaryText}
        onKeyDown={handleSliderKeyDown}
        className="focus-ring rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)]"
      >
        <div
          ref={scrollerRef}
          className="thin-scroll overflow-x-auto overflow-y-hidden"
          style={{
            WebkitMaskImage:
              "linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%)",
            maskImage:
              "linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%)",
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            preserveAspectRatio="none"
            className="block h-[124px] w-full min-w-[780px] touch-pan-x select-none sm:h-[132px]"
            aria-hidden="true"
            style={{ cursor: scrubbing ? "grabbing" : "crosshair" }}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerLeave={handleSvgPointerLeave}
          >
            {/* Active Iyal translucent highlight band */}
            {activeSeg && (
              <rect
                x={chapterX(activeSeg.start) - 3}
                y={4}
                width={Math.max(8, chapterX(activeSeg.end) - chapterX(activeSeg.start) + 6)}
                height={108}
                rx={4}
                fill={palette.paal[activeSeg.paalKey]}
                opacity={palette.isLight ? 0.14 : 0.12}
              />
            )}

            {/* Jump / reshuffle arcs */}
            <g fill="none" strokeLinecap="round">
              {visibleArcs.map((arc, i) => {
                const isTouching = focusId != null && (arc.source === focusId || arc.target === focusId);
                const stroke = arcColorFor(arc);
                const opacity = arcBaseOpacity(arc);
                const sw =
                  arc.kind === "concordance"
                    ? isTouching
                      ? 2.1
                      : 1.4
                    : arc.isKadal
                      ? 1.7
                      : isTouching
                        ? 1.65
                        : 0.9;
                const dash =
                  arc.kind === "same" && !arc.isKadal
                    ? "4 3"
                    : arc.kind === "helix"
                      ? "2 3"
                      : undefined;
                return (
                  <path
                    key={`${arc.kind}-${arc.source}-${arc.target}-${i}`}
                    d={arcPath(
                      arc.source,
                      arc.target,
                      arc.kind === "helix" ? 64 : 68,
                      arc.kind === "helix" ? 1.1 : 0.72
                    )}
                    stroke={stroke}
                    strokeWidth={sw}
                    strokeOpacity={opacity}
                    strokeDasharray={dash}
                    className={transitionCls}
                  />
                );
              })}
            </g>

            {/* Canonical baseline spine */}
            <line
              x1={PAD_X}
              y1={SPINE_Y}
              x2={VIEW_W - PAD_X}
              y2={SPINE_Y}
              stroke={mutedStroke}
              strokeOpacity={0.45}
              strokeWidth={1}
            />

            {/* 133 Chapter ticks (hollow circles = orphans, diamonds = 1-chapter hinges) */}
            <g>
              {nodes.map((n) => {
                const x = chapterX(n.id);
                const deg = degreeById.get(n.id) ?? 0;
                const isOrphan = deg === 0;
                const isHinge = n.id === 38 || n.id === 76;
                const isFocused = n.id === focusId;
                const isSelected = n.id === selectedId;
                const inActiveIyal = !activeIyalSet || activeIyalSet.has(n.id);
                const paalCol = palette.paal[n.paalKey];
                const orphanEmphasis = activeLayer === "orphans" && isOrphan;
                const tickLen = isOrphan ? 16 : Math.min(22, 6 + deg * 0.95);
                const op = !inActiveIyal
                  ? 0.2
                  : activeLayer === "orphans"
                    ? isOrphan
                      ? 1
                      : 0.22
                    : 0.92;

                return (
                  <g key={n.id} opacity={op} className={transitionCls}>
                    <line
                      x1={x}
                      y1={SPINE_Y}
                      x2={x}
                      y2={SPINE_Y + tickLen}
                      stroke={orphanEmphasis ? hingeColor : paalCol}
                      strokeWidth={isFocused || isSelected || orphanEmphasis ? 1.8 : 1.05}
                      strokeDasharray={isOrphan ? "2 2" : undefined}
                    />
                    {isOrphan && (
                      <circle
                        cx={x}
                        cy={SPINE_Y + tickLen + 2.5}
                        r={orphanEmphasis || isFocused ? 2.9 : 2.1}
                        fill={palette.canvasBg}
                        stroke={orphanEmphasis ? hingeColor : paalCol}
                        strokeWidth={1.25}
                      />
                    )}
                    {isHinge && (
                      <>
                        <polygon
                          points={`${x},${SPINE_Y - 7} ${x + 4},${SPINE_Y - 3} ${x},${SPINE_Y + 1} ${x - 4},${SPINE_Y - 3}`}
                          fill={hingeColor}
                        />
                        <text
                          x={x}
                          y={SPINE_Y - 10}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="700"
                          fill={hingeColor}
                          fontFamily="system-ui, sans-serif"
                        >
                          #{n.id}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Focused / selected vertical hairline cursor */}
            {(focusId != null || selectedId != null) && (
              <g pointerEvents="none">
                <line
                  x1={chapterX(focusId ?? selectedId ?? cursorId)}
                  y1={8}
                  x2={chapterX(focusId ?? selectedId ?? cursorId)}
                  y2={108}
                  stroke={fgColor}
                  strokeOpacity={0.6}
                  strokeWidth={1.2}
                />
                <circle
                  cx={chapterX(focusId ?? selectedId ?? cursorId)}
                  cy={SPINE_Y}
                  r={4.2}
                  fill={palette.paal[readoutNode.paalKey]}
                  stroke={fgColor}
                  strokeWidth={1.4}
                />
              </g>
            )}

            {/* 13 clickable Iyal proportional bands */}
            <g>
              {segments.map((seg, idx) => {
                const x1 = chapterX(seg.start) - 2.6;
                const x2 = chapterX(seg.end) + 2.6;
                const isSelectedSeg = activeIyalKey === seg.key;
                const baseOp = idx % 2 === 0 ? 0.56 : 0.34;
                return (
                  <rect
                    key={seg.key}
                    x={x1}
                    y={109}
                    width={Math.max(5.2, x2 - x1 - 1.2)}
                    height={8}
                    rx={2}
                    fill={palette.paal[seg.paalKey]}
                    opacity={isSelectedSeg ? 1 : baseOp}
                    stroke={isSelectedSeg ? fgColor : "none"}
                    strokeWidth={isSelectedSeg ? 1.2 : 0}
                    style={{ cursor: "pointer" }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onPointerMove={(e) => e.stopPropagation()}
                    onPointerUp={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleIyal(isSelectedSeg ? null : seg.key);
                    }}
                  >
                    <title>
                      {`${seg.iyal} (${seg.start}–${seg.end}, ${seg.count} ch, ${seg.orphanCount} orphan${seg.isHinge ? ", 1-chapter hinge" : ""}) — click to spotlight`}
                    </title>
                  </rect>
                );
              })}
            </g>

            {/* 3 Paal labels incl. truthful காமத்துப்பால் source label */}
            <g fontSize="9.5" fontWeight="600" fill={fgColor} fillOpacity="0.8">
              {paalBrackets.map((b) => {
                const cx = (chapterX(b.start) + chapterX(b.end)) / 2;
                return (
                  <text
                    key={b.key}
                    x={cx}
                    y={128}
                    textAnchor="middle"
                    fontFamily="Noto Serif Tamil, system-ui, sans-serif"
                  >
                    {b.label}
                  </text>
                );
              })}
            </g>
          </svg>
        </div>
      </div>

      {/* Expandable semantic 13-Iyal table (accessible fallback & exact numeric proof) */}
      {detailsOpen && (
        <div className="thin-scroll max-h-40 overflow-auto rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)]">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="sticky top-0 bg-[var(--glass-bg-strong)] text-[10px] uppercase tracking-wide opacity-80">
              <tr>
                <th className="px-2.5 py-1.5">Iyal</th>
                <th className="px-2 py-1.5">Paal (source)</th>
                <th className="px-2 py-1.5 text-right">Range</th>
                <th className="px-2 py-1.5 text-right">Ch</th>
                <th className="px-2 py-1.5 text-right">Orphans</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((seg) => {
                const active = activeIyalKey === seg.key;
                return (
                  <tr
                    key={seg.key}
                    className={`border-t border-[var(--glass-border)] ${active ? "bg-[var(--surface-hover)]" : ""}`}
                  >
                    <td className="px-2.5 py-1">
                      <button
                        type="button"
                        onClick={() => onToggleIyal(active ? null : seg.key)}
                        aria-pressed={active}
                        className="focus-ring font-tamil inline-flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-left font-medium hover:underline"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: palette.paal[seg.paalKey] }}
                          aria-hidden="true"
                        />
                        <span>{seg.iyal}</span>
                        {seg.isHinge && (
                          <span className="font-sans text-[10px] font-semibold text-[var(--warning-text)]">
                            hinge
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="font-tamil px-2 py-1 opacity-75">
                      {seg.sourcePaalLabel !== seg.paalLabel
                        ? `${seg.paalLabel} (${seg.sourcePaalLabel})`
                        : seg.paalLabel}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums opacity-80">
                      {seg.start === seg.end ? `#${seg.start}` : `#${seg.start}–${seg.end}`}
                    </td>
                    <td className="px-2 py-1 text-right tabular-nums">{seg.count}</td>
                    <td className="px-2 py-1 text-right tabular-nums">
                      {seg.orphanCount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Wrapper>
  );
}
