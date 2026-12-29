"use client";

import {
  ChevronRight,
  CloudRain,
  Compass,
  Droplets,
  Dna,
  Flower2,
  HeartPulse,
  Orbit,
  Sparkles,
  Sprout,
  Waves,
  X,
} from "lucide-react";
import type { ConcordanceSummary } from "@/components/hud/KuralDrawer";
import type {
  GravityWell,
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
  lifeStages: LifeStage[];
  activeLifeStage: LifeStageId | null;
  onSelectLifeStage: (id: LifeStageId | null) => void;
  gravityWells: GravityWell[];
  disabledVirtues: Set<VirtueId>;
  onToggleVirtue: (id: VirtueId) => void;
  detachedCount: number;
  totalDependents: number;
  ulluraiMotifs: UlluraiMotif[];
  activeMotif: MotifId | null;
  drawerOpen?: boolean;
  concordanceSummary?: ConcordanceSummary | null;
  onJumpConcordanceMatch?: (dir: 1 | -1) => void;
  onClearConcordance?: () => void;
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
  lifeStages,
  activeLifeStage,
  onSelectLifeStage,
  gravityWells,
  disabledVirtues,
  onToggleVirtue,
  detachedCount,
  totalDependents,
  ulluraiMotifs,
  activeMotif,
  drawerOpen,
  concordanceSummary,
  onJumpConcordanceMatch,
  onClearConcordance,
  onSelectMotif,
  onOpenFirstMotifChapter,
}: ModeDockProps) {
  const stabilityPct =
    totalDependents > 0
      ? Math.max(0, Math.round(((totalDependents - detachedCount) / totalDependents) * 100))
      : 100;

  const activeMotifObj = ulluraiMotifs.find((m) => m.id === activeMotif) ?? null;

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

      {/* Contextual mode-specific control strip */}
      {mode === "universe" && (
        <div className="glass-panel pointer-events-auto flex items-center gap-3 rounded-full px-4 py-1.5 text-[11px] font-medium">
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
        <div className="glass-panel pointer-events-auto flex max-w-full flex-col items-center gap-2 rounded-2xl px-3 py-2.5 sm:flex-row sm:gap-3">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {gravityWells.map((w) => {
              const isOn = !disabledVirtues.has(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onToggleVirtue(w.id)}
                  aria-pressed={isOn}
                  className={`focus-ring flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition-all ${
                    isOn
                      ? "border-transparent bg-[var(--surface-hover)] font-semibold"
                      : "border-dashed border-[var(--glass-border)] opacity-50 line-through"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full transition-opacity"
                    style={{ backgroundColor: w.color, opacity: isOn ? 1 : 0.25 }}
                    aria-hidden="true"
                  />
                  <span className="font-tamil">{w.tamil}</span>
                </button>
              );
            })}
          </div>
          <div
            className="flex items-center gap-2 border-t border-[var(--glass-border)] pt-1.5 text-[11px] font-medium sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0"
            role="status"
            aria-live="polite"
          >
            <Compass className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            <span>
              {detachedCount > 0 ? (
                <>
                  <strong style={{ color: "var(--warning-text)" }}>{detachedCount}</strong>{" "}
                  chapters drifting · <span>{stabilityPct}% stable</span>
                </>
              ) : (
                <span>All chapters steady</span>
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

      {/* Primary 4-tab floating bottom dock */}
      <nav
        className="glass-panel-strong pointer-events-auto flex items-center gap-1 rounded-2xl p-1.5"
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
              className={`focus-ring flex min-h-11 min-w-[72px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1.5 transition-all sm:min-w-[118px] sm:flex-row sm:gap-2 sm:px-4 ${
                active
                  ? "bg-[var(--surface-hover)] font-semibold text-[var(--accent)] shadow-inner"
                  : "opacity-75 hover:bg-[var(--surface-hover)] hover:opacity-100"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="flex flex-col items-center leading-none sm:items-start">
                <span className="font-tamil text-[11px] sm:text-xs">{tab.tamil}</span>
                <span className="hidden text-[10px] opacity-65 sm:block">{tab.english}</span>
              </div>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
