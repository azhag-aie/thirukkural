"use client";

import { useState } from "react";
import { HeartHandshake, X } from "lucide-react";
import { MOODS, type MoodId, type MoodPreset } from "@/lib/moods";

interface MoodBarProps {
  activeMood: MoodId | null;
  onSelectMood: (mood: MoodPreset | null) => void;
  hidden?: boolean;
}

export default function MoodBar({ activeMood, onSelectMood, hidden }: MoodBarProps) {
  const [expanded, setExpanded] = useState(false);

  if (hidden) return null;

  const activeObj = MOODS.find((m) => m.id === activeMood) ?? null;

  return (
    <div className="pointer-events-none fixed left-3 top-[var(--topbar-offset)] z-20 flex max-w-[calc(100vw-24px)] flex-col items-start gap-2 sm:left-5 sm:top-[82px]">
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={`glass-panel focus-ring flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--surface-hover)] ${
            activeObj ? "ring-1 ring-current" : ""
          }`}
          style={activeObj ? { color: activeObj.color } : undefined}
        >
          <HeartHandshake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-tamil">
            {activeObj ? activeObj.tamil : "மனநிலை"}
          </span>
          <span className="hidden opacity-75 sm:inline">
            {activeObj ? `· ${activeObj.english}` : "· What’s on your mind?"}
          </span>
        </button>

        {activeObj && (
          <button
            type="button"
            onClick={() => onSelectMood(null)}
            aria-label="Clear mood filter"
            className="glass-panel focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-full opacity-85 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {expanded && (
        <div
          className="glass-panel-strong pointer-events-auto flex flex-col gap-2 rounded-2xl p-2.5 sm:max-w-xs"
          role="group"
          aria-label="Pick a mood to jump to matching Kurals"
        >
          <p className="px-1 text-[11px] opacity-70">
            Pick a feeling to fly straight to the best Kural:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MOODS.map((m) => {
              const selected = activeMood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    onSelectMood(selected ? null : m);
                    setExpanded(false);
                  }}
                  className={`focus-ring flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-xs transition-all ${
                    selected
                      ? "border-current bg-[var(--surface-hover)] font-semibold"
                      : "border-[var(--glass-border)] hover:bg-[var(--surface-hover)]"
                  }`}
                  style={selected ? { color: m.color } : undefined}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: m.color }}
                    aria-hidden="true"
                  />
                  <span className="font-tamil">{m.tamil}</span>
                  <span className="text-[10px] opacity-70">{m.english}</span>
                </button>
              );
            })}
          </div>
          {activeObj && (
            <p className="border-t border-[var(--glass-border)] px-1 pt-1.5 text-[11px] italic opacity-80">
              “{activeObj.tagline}”
            </p>
          )}
        </div>
      )}
    </div>
  );
}
