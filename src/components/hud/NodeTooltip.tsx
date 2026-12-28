"use client";

import { forwardRef } from "react";
import { ArrowUpRight, Sparkles, X } from "lucide-react";
import type { AthikaramNode, ThemeId } from "@/types/universe";
import { THEMES } from "@/lib/themes";

interface NodeTooltipProps {
  node: AthikaramNode | null;
  theme: ThemeId;
  onOpenChapter: (id: number) => void;
  onDismiss: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

const NodeTooltip = forwardRef<HTMLDivElement, NodeTooltipProps>(
  function NodeTooltip(
    { node, theme, onOpenChapter, onDismiss, onPointerEnter, onPointerLeave },
    ref
  ) {
    const palette = THEMES[theme];
    const accent = node ? palette.paal[node.paalKey] : "#f59e0b";
    const onAccent = node ? palette.onPaal[node.paalKey] : "#050711";

    return (
      <div
        ref={ref}
        role={node ? "region" : undefined}
        aria-label={node ? `Preview Athikaram ${node.id}: ${node.english}` : undefined}
        aria-hidden={!node}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        className="glass-panel-strong fixed left-0 top-0 z-[45] w-[264px] rounded-2xl p-3.5 text-xs transition-opacity duration-150"
        style={{
          opacity: 0,
          pointerEvents: "none",
          willChange: "transform, opacity",
        }}
      >
        {node && (
          <div className="space-y-2.5">
            {/* Header row: Paal pill + #id + dismiss button */}
            <div className="flex items-center gap-1.5">
              <span
                className="font-tamil inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: accent, color: onAccent }}
              >
                {node.paal}
              </span>
              <span className="text-[11px] font-medium opacity-65">#{node.id}</span>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close preview"
                className="focus-ring ml-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-full opacity-70 transition-colors hover:bg-[var(--surface-hover)] hover:opacity-100 active:scale-95"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Chapter title */}
            <div className="space-y-0.5">
              <h3 className="font-tamil text-base font-bold leading-snug">
                {node.tamil}
              </h3>
              <p className="text-xs font-medium opacity-80">{node.english}</p>
            </div>

            {/* Iyal & Kural range */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] opacity-70">
              <span className="font-tamil">{node.iyal}</span>
              <span aria-hidden="true">·</span>
              <span>
                Kurals {node.kuralStart}–{node.kuralEnd}
              </span>
            </div>

            {/* Top 2 concept tags */}
            {node.concepts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {node.concepts.slice(0, 2).map((concept) => (
                  <span
                    key={concept}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--glass-border)] px-2 py-0.5 text-[10px] font-medium opacity-85"
                    style={{ backgroundColor: "var(--surface-inner)" }}
                  >
                    <Sparkles className="h-2.5 w-2.5 opacity-75" aria-hidden="true" />
                    <span className="font-tamil">{concept}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Primary clickable CTA */}
            <button
              type="button"
              onClick={() => onOpenChapter(node.id)}
              className="focus-ring flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-transform hover:brightness-105 active:scale-[0.98]"
              style={{
                backgroundColor: accent,
                color: onAccent,
              }}
            >
              <span>Open Chapter</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    );
  }
);

export default NodeTooltip;
