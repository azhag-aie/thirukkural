"use client";

import { useState } from "react";
import {
  ChevronRight,
  CloudRain,
  Compass,
  Droplets,
  Dna,
  Flower2,
  GitCommitHorizontal,
  HeartPulse,
  Orbit,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Waves,
  X,
} from "lucide-react";
import type { ConcordanceSummary } from "@/components/hud/KuralDrawer";
import type {
  GravityWell,
  LensMode,
  LifeStage,
  LifeStageId,
  MotifId,
  UlluraiMotif,
  ViewMode,
  VirtueId,
} from "@/types/universe";

interface ModeDockProps {
  mode: ViewMode;
  onChangeMode: (m: ViewMode) => void;
  lens: LensMode;
  onChangeLens: (l: LensMode) => void;
  lifeStages: LifeStage[];
  activeLifeStage: LifeStageId | null;
  onSelectLifeStage: (id: LifeStageId | null) => void;
  gravityWells: GravityWell[];
  virtueWeights: Record<VirtueId, number>;
  focusedVirtue: VirtueId;
  onChangeVirtueWeight: (id: VirtueId, weight: number) => void;
  onToggleVirtue: (id: VirtueId) => void;
  detachedCount: number;
  reparentedCount: number;
  stabilityPct: number;
  stabilityCurve: number[];
  ulluraiMotifs: UlluraiMotif[];
  activeMotif: MotifId | null;
  drawerOpen?: boolean;
  concordanceSummary?: ConcordanceSummary | null;
  onJumpConcordanceMatch?: (dir: 1 | -1) => void;
  onClearConcordance?: () => void;
  ribbonOpen?: boolean;
  onToggleRibbon?: () => void;
  ribbonSlot?: React.ReactNode;
  onSelectMotif: (id: MotifId | null) => void;
  onOpenFirstMotifChapter: (chapterId: number) => void;
}

const TABS: Array<{
  id: ViewMode;
  tamil: string;
  english: string;
  icon: typeof Sparkles;
}> = [
  { id: "universe", tamil: "பிரபஞ்சம்", english: "Universe", icon: Sparkles },
  { id: "helix", tamil: "வாழ்வியல்", english: "Life Helix", icon: Dna },
  { id: "gravity", tamil: "அற ஈர்ப்பு", english: "Gravity Wells", icon: Orbit },
  { id: "ullurai", tamil: "உள்ளுறை", english: "Ullurai Mirror", icon: Waves },
];

const MOTIF_ICONS: Record<MotifId, typeof CloudRain> = {
  rain: CloudRain,
  ocean: Droplets,
  lotus: Flower2,
  farming: Sprout,
  medicine: HeartPulse,
};

export default function ModeDock({
  mode,
  onChangeMode,
  lens,
  onChangeLens,
  lifeStages,
  activeLifeStage,
  onSelectLifeStage,
  gravityWells,
  virtueWeights,
  focusedVirtue,
  onChangeVirtueWeight,
  onToggleVirtue,
  detachedCount,
  reparentedCount,
  stabilityPct,
  stabilityCurve,
  ulluraiMotifs,
  activeMotif,
  drawerOpen,
  concordanceSummary,
  onJumpConcordanceMatch,
  onClearConcordance,
  ribbonOpen,
  onToggleRibbon,
  ribbonSlot,
  onSelectMotif,
  onOpenFirstMotifChapter,
}: ModeDockProps) {
  const [slidersOpenMobile, setSlidersOpenMobile] = useState(false);

  const activeMotifObj = ulluraiMotifs.find((m) => m.id === activeMotif) ?? null;

  const curvePath = stabilityCurve
    .map((pct, i) => {
      const x = (i / Math.max(1, stabilityCurve.length - 1)) * 108 + 4;
      const y = 30 - (pct / 100) * 24;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const curWeight = virtueWeights[focusedVirtue] ?? 1;
  const curDotX = curWeight * 108 + 4;
  const curDotY = 30 - (stabilityPct / 100) * 24;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-2 pb-safe transition-[padding] duration-300 sm:px-4 sm:pb-4 ${
        drawerOpen ? "md:pr-[var(--drawer-clearance)]" : ""
      }`}
    >
      {/* Active concordance pill when drawer is closed */}
      {!drawerOpen && concordanceSummary && concordanceSummary.terms.length > 0 && (
        <div
          className="glass-panel-strong pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px]"
          role="status"
          aria-live="polite"
        >
          {concordanceSummary.terms.map((t, idx) => (
            <span
              key={t.key}
              className={`font-tamil rounded-full px-2 py-0.5 font-semibold ${
                idx === 0
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface-hover)] ring-2 ring-[var(--ring)]"
              }`}
            >
              {t.key}
            </span>
          ))}
          <span className="opacity-80">
            {concordanceSummary.terms.length === 2
              ? `${concordanceSummary.sharedChapterCount} shared ch`
              : `${concordanceSummary.chapterCount} ch · ${concordanceSummary.kuralCount} kurals`}
          </span>
          {onJumpConcordanceMatch && (
            <button
              type="button"
              onClick={() => onJumpConcordanceMatch(1)}
              className="focus-ring inline-flex min-h-8 cursor-pointer items-center gap-0.5 rounded-full px-2 font-semibold hover:bg-[var(--surface-hover)]"
            >
              <span>Next</span>
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {onClearConcordance && (
            <button
              type="button"
              onClick={onClearConcordance}
              aria-label="Clear active word concordance"
              className="focus-ring flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-75 hover:bg-[var(--surface-hover)] hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Optional canonical 1-133 Iyal arc ribbon above contextual controls */}
      {ribbonSlot}

      {/* Contextual mode-specific control strip */}
      {mode === "universe" && (
        <div className="glass-panel pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2.5 rounded-2xl px-3 py-1.5 text-[11px] font-medium sm:rounded-full sm:px-4">
          <div className="flex items-center gap-2.5">
            {lens === "paal" && (
              <>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--aram)" }} aria-hidden="true" />
                  <span className="font-tamil">அறத்துப்பால்</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--porul)" }} aria-hidden="true" />
                  <span className="font-tamil">பொருட்பால்</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--inbam)" }} aria-hidden="true" />
                  <span className="font-tamil">இன்பத்துப்பால்</span>
                </span>
              </>
            )}
            {lens === "spread" && (
              <span className="flex items-center gap-1.5">
                <span className="opacity-75">Low</span>
                <span
                  className="h-2 w-16 rounded-full"
                  style={{ background: "linear-gradient(90deg, #14b8a6, #f59e0b)" }}
                  aria-hidden="true"
                />
                <span className="opacity-75">High wording spread</span>
              </span>
            )}
            {lens === "voice" && (
              <>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--aram)" }} aria-hidden="true" />
                  <span className="font-tamil">மு.வ.</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--porul)" }} aria-hidden="true" />
                  <span className="font-tamil">கலைஞர்</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--ring)" }} aria-hidden="true" />
                  <span className="font-tamil">பாப்பையா</span>
                </span>
              </>
            )}
          </div>
          <div
            className="flex items-center gap-1 border-l border-[var(--glass-border)] pl-2"
            role="radiogroup"
            aria-label="Universe coloring lens"
          >
            {(
              [
                { id: "paal", label: "Paal" },
                { id: "spread", label: "Spread" },
                { id: "voice", label: "Voice" },
              ] as Array<{ id: LensMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={lens === opt.id}
                onClick={() => onChangeLens(opt.id)}
                className={`focus-ring cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  lens === opt.id
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "opacity-75 hover:bg-[var(--surface-hover)] hover:opacity-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === "helix" && (
        <div
          className="glass-panel pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl px-2.5 py-2"
          aria-label="Human lifecycle stages"
        >
          <button
            type="button"
            onClick={() => onSelectLifeStage(null)}
            aria-pressed={activeLifeStage === null}
            className={`focus-ring min-h-10 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeLifeStage === null
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "opacity-85 hover:bg-[var(--surface-hover)]"
            }`}
          >
            All (133)
          </button>
          {lifeStages.map((stage) => {
            const active = activeLifeStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onSelectLifeStage(active ? null : stage.id)}
                aria-pressed={active}
                title={`${stage.english}: ${stage.subtitle}`}
                className={`focus-ring flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs transition-all ${
                  active
                    ? "font-semibold ring-1 ring-current"
                    : "opacity-80 hover:bg-[var(--surface-hover)]"
                }`}
                style={active ? { color: stage.color, background: "var(--surface-hover)" } : undefined}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: stage.color }}
                  aria-hidden="true"
                />
                <span className="font-tamil">{stage.tamil}</span>
              </button>
            );
          })}
        </div>
      )}

      {mode === "gravity" && (
        <div className="glass-panel pointer-events-auto flex max-w-full flex-col items-center gap-2 rounded-2xl px-3 py-2 sm:flex-row sm:gap-3">
          <button
            type="button"
            onClick={() => setSlidersOpenMobile((v) => !v)}
            aria-expanded={slidersOpenMobile}
            className="focus-ring flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--glass-border)] px-3 text-xs font-medium sm:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tune Virtues · {stabilityPct}% stable</span>
          </button>

          <div
            className={`grid w-full grid-cols-2 gap-x-3 gap-y-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-3 ${
              slidersOpenMobile ? "grid" : "hidden sm:flex"
            }`}
          >
            {gravityWells.map((w) => {
              const weight = virtueWeights[w.id] ?? 1;
              const pct = Math.round(weight * 100);
              const isOn = weight > 0.05;
              return (
                <div key={w.id} className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onToggleVirtue(w.id)}
                      aria-pressed={isOn}
                      className={`focus-ring flex cursor-pointer items-center gap-1 rounded px-1 transition-opacity ${
                        isOn ? "font-semibold" : "opacity-50 line-through"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: w.color, opacity: Math.max(0.2, weight) }}
                        aria-hidden="true"
                      />
                      <span className="font-tamil">{w.tamil}</span>
                    </button>
                    <span className="tabular-nums text-[10px] opacity-70">{pct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={pct}
                    aria-label={`${w.english} gravity strength`}
                    onChange={(e) => onChangeVirtueWeight(w.id, Number(e.target.value) / 100)}
                    className="h-1.5 w-full cursor-pointer accent-[var(--accent)] sm:w-20"
                  />
                </div>
              );
            })}
          </div>

          <div
            className="flex items-center gap-2 border-t border-[var(--glass-border)] pt-1.5 text-[11px] font-medium sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0"
            role="status"
            aria-live="polite"
          >
            <svg
              width="116"
              height="34"
              viewBox="0 0 116 34"
              className="hidden shrink-0 sm:block"
              aria-hidden="true"
            >
              <line x1="4" y1="30" x2="112" y2="30" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
              <path d={curvePath} fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={curDotX} cy={curDotY} r="3.2" fill="var(--accent)" />
            </svg>
            <Compass className="h-3.5 w-3.5 shrink-0 opacity-70 sm:hidden" aria-hidden="true" />
            <span className="whitespace-nowrap">
              {detachedCount > 0 || reparentedCount > 0 ? (
                <>
                  <strong style={{ color: "var(--warning-text)" }}>{detachedCount}</strong> drift ·{" "}
                  <strong>{reparentedCount}</strong> shifted · {stabilityPct}%
                </>
              ) : (
                <span>All chapters steady · 100%</span>
              )}
            </span>
          </div>
        </div>
      )}

      {mode === "ullurai" && (
        <div className="glass-panel pointer-events-auto flex max-w-full flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {ulluraiMotifs.map((m) => {
              const Icon = MOTIF_ICONS[m.id];
              const active = activeMotif === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMotif(active ? null : m.id)}
                  aria-pressed={active}
                  className={`focus-ring flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs transition-all ${
                    active
                      ? "bg-[var(--surface-hover)] font-semibold ring-1 ring-current"
                      : "opacity-80 hover:bg-[var(--surface-hover)]"
                  }`}
                  style={active ? { color: m.color } : undefined}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-tamil">{m.tamil}</span>
                </button>
              );
            })}
          </div>
          {activeMotifObj && (
            <div className="flex items-center gap-2 text-[11px] opacity-85">
              <span>
                {activeMotifObj.english}: {activeMotifObj.chapterIds.length} chapters ·{" "}
                {activeMotifObj.kuralNumbers.length} matched kurals
              </span>
              {activeMotifObj.chapterIds[0] && (
                <button
                  type="button"
                  onClick={() => onOpenFirstMotifChapter(activeMotifObj.chapterIds[0])}
                  className="focus-ring min-h-9 cursor-pointer rounded-lg px-2 underline decoration-dotted underline-offset-2"
                >
                  Read first chapter
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Primary 4-tab floating bottom dock + canonical spine toggle */}
      <nav
        className="glass-panel-strong pointer-events-auto flex max-w-full items-center gap-1 rounded-2xl p-1 sm:p-1.5"
        aria-label="3D visualization modes"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChangeMode(tab.id)}
              className={`focus-ring flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 transition-all sm:min-w-[118px] sm:flex-none sm:flex-row sm:gap-2 sm:px-4 ${
                active
                  ? "bg-[var(--surface-hover)] font-semibold text-[var(--accent)] shadow-inner"
                  : "opacity-75 hover:bg-[var(--surface-hover)] hover:opacity-100"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="flex flex-col items-center leading-none sm:items-start">
                <span className="font-tamil whitespace-nowrap text-[10px] sm:text-xs">{tab.tamil}</span>
                <span className="hidden text-[10px] opacity-65 sm:block">{tab.english}</span>
              </div>
            </button>
          );
        })}
        {onToggleRibbon && (
          <>
            <span
              role="separator"
              aria-orientation="vertical"
              className="mx-0.5 h-7 w-px shrink-0 border-l border-[var(--glass-border)]"
            />
            <button
              type="button"
              aria-pressed={Boolean(ribbonOpen)}
              aria-label="Toggle Thirukkural Atlas visualizations"
              title="Thirukkural Atlas (Spine · Prosody · Scholars · Ethics)"
              onClick={onToggleRibbon}
              className="focus-ring flex min-h-11 min-w-[46px] shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 opacity-80 transition-colors hover:bg-[var(--surface-hover)] hover:opacity-100 aria-[pressed=true]:bg-[var(--accent)] aria-[pressed=true]:font-semibold aria-[pressed=true]:text-[var(--on-accent)] aria-[pressed=true]:opacity-100 sm:min-w-[82px] sm:flex-row sm:gap-1.5 sm:px-3"
            >
              <GitCommitHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="flex flex-col items-center leading-none sm:items-start">
                <span className="font-tamil whitespace-nowrap text-[10px] sm:text-xs">அட்லஸ்</span>
                <span className="hidden text-[10px] opacity-75 sm:block">Atlas</span>
              </div>
            </button>
          </>
        )}
      </nav>
    </div>
  );
}
