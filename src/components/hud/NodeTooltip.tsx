"use client";

import type { AthikaramNode, ThemeId } from "@/types/universe";
import { THEMES } from "@/lib/themes";

interface NodeTooltipProps {
  node: AthikaramNode | null;
  x: number;
  y: number;
  theme: ThemeId;
}

export default function NodeTooltip({ node, x, y, theme }: NodeTooltipProps) {
  if (!node) return null;
  const palette = THEMES[theme];
  const color = palette.paal[node.paalKey];

  return (
    <div
      className="glass-panel-strong pointer-events-none fixed left-0 top-0 z-[45] hidden max-w-xs rounded-xl px-3 py-2 text-xs md:block"
      style={{
        transform: `translate3d(${Math.min(x + 14, window.innerWidth - 260)}px, ${Math.max(y - 58, 12)}px, 0)`,
      }}
      aria-hidden="true"
    >
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="font-tamil text-sm font-bold leading-snug">{node.tamil}</span>
        <span className="ml-auto shrink-0 opacity-60">#{node.id}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-3 text-[11px] opacity-75">
        <span className="truncate">{node.english}</span>
        <span className="font-tamil shrink-0">{node.paal}</span>
      </div>
    </div>
  );
}
