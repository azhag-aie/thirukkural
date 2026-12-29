"use client";

import { useMemo, useState } from "react";
import { Table2 } from "lucide-react";
import type { AthikaramNode, EthicsFilter, PaalKey, ThemeId } from "@/types/universe";
import { THEMES } from "@/lib/themes";
import {
  MIRROR_PAIRS,
  computeEthicsSummary,
  matchesEthicsFilter,
} from "@/lib/polarity";

interface EthicsMirrorProps {
  nodes: AthikaramNode[];
  activeFilter: EthicsFilter;
  paalFilter: PaalKey | "all";
  selectedId: number | null;
  hoveredId: number | null;
  theme: ThemeId;
  onChangeFilter: (f: EthicsFilter) => void;
  onChangePaalFilter: (p: PaalKey | "all") => void;
  onSelectNode: (id: number, kuralNumber?: number) => void;
  onHoverNode: (id: number | null) => void;
}

const VIEW_W = 1064;
const VIEW_H = 128;
const PAD_X = 16;
const PLOT_W = VIEW_W - PAD_X * 2;
const MID_Y = 66;
const BAR_MAX = 36;

function chX(id: number): number {
  return PAD_X + ((id - 1) / 132) * PLOT_W;
}

const FILTERS: Array<{ id: EthicsFilter; label: string }> = [
  { id: "all", label: "All (133)" },
  { id: "negTitle", label: "-ாமை Titles (23)" },
  { id: "taNeg", label: "Tamil Neg 3+" },
  { id: "enNeg", label: "English Neg 5+" },
  { id: "simile", label: "Uvamai (54)" },
  { id: "pairs", label: "Mirror Pairs (12)" },
];

export default function EthicsMirror({
  nodes,
  activeFilter,
  paalFilter,
  selectedId,
  hoveredId,
  theme,
  onChangeFilter,
  onChangePaalFilter,
  onSelectNode,
  onHoverNode,
}: EthicsMirrorProps) {
  const palette = THEMES[theme];
  const [pairsOpen, setPairsOpen] = useState(false);

  const summary = useMemo(() => computeEthicsSummary(nodes), [nodes]);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const focusNode = nodeById.get(hoveredId ?? selectedId ?? 20) ?? nodes[0];
  const focusPol = focusNode.polarity ?? [0, 0, 0, 0];

  const fg = palette.isLight ? "#0f172a" : "#f1f5f9";
  const muted = palette.isLight ? "#64748b" : "#94a3b8";
  const warn = palette.isLight ? "#92400e" : "#fbbf24";
  const simCol = palette.isLight ? "#0284c7" : "#38bdf8";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div role="group" aria-label="Ethics polarity filter" className="flex flex-wrap items-center gap-1">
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

        <div className="flex flex-wrap items-center gap-1">
          {(["all", "aram", "porul", "inbam"] as const).map((pf) => (
            <button
              key={pf}
              type="button"
              aria-pressed={paalFilter === pf}
              onClick={() => onChangePaalFilter(pf)}
              className="focus-ring inline-flex min-h-9 cursor-pointer items-center whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2 text-[11px] capitalize hover:bg-[var(--surface-hover)] aria-[pressed=true]:bg-[var(--surface-hover)] aria-[pressed=true]:font-semibold aria-[pressed=true]:ring-1 aria-[pressed=true]:ring-[var(--accent)] sm:min-h-8"
            >
              {pf === "all" ? "All Paal" : pf}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={pairsOpen}
            onClick={() => setPairsOpen((v) => !v)}
            className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2 text-[11px] font-medium hover:bg-[var(--surface-hover)] sm:min-h-8"
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pairs</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-tamil font-medium">
          #{focusNode.id} {focusNode.tamil} · Tamil neg {focusPol[0]}/10 · English neg {focusPol[1]}/10 · Uvamai {focusPol[2]}
          {focusPol[3] === 1 ? " · -ாமை title" : ""}
        </span>
        <span className="opacity-65">
          Up=Tamil ({summary.taNegKurals}) · Down=English ({summary.enNegKurals}) · Ring=-ாமை · ◇=Uvamai ({summary.simileKurals})
        </span>
      </div>

      <div className="focus-ring rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)]">
        <div
          className="thin-scroll overflow-x-auto overflow-y-hidden"
          style={{
            WebkitMaskImage: "linear-gradient(90deg, transparent 0, #000 10px, #000 calc(100% - 10px), transparent 100%)",
            maskImage: "linear-gradient(90deg, transparent 0, #000 10px, #000 calc(100% - 10px), transparent 100%)",
          }}
        >
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            preserveAspectRatio="none"
            className="block h-[120px] w-full min-w-[780px] touch-pan-x select-none sm:h-[128px]"
            aria-label="Diverging bipolar ethics strip comparing Tamil and English negation with Uvamai simile markers and 12 mirror chapter pairs"
          >
            {/* Mirror-pair arches */}
            {(activeFilter === "pairs" || activeFilter === "all") && (
              <g fill="none">
                {MIRROR_PAIRS.map(([a, b, label]) => {
                  const x1 = chX(a);
                  const x2 = chX(b);
                  const mx = (x1 + x2) / 2;
                  const lift = Math.max(12, Math.min(48, Math.abs(b - a) * 1.1));
                  const hi =
                    activeFilter === "pairs" ||
                    hoveredId === a ||
                    hoveredId === b ||
                    selectedId === a ||
                    selectedId === b;
                  return (
                    <path
                      key={`${a}-${b}`}
                      d={`M ${x1.toFixed(1)} 109 Q ${mx.toFixed(1)} ${(109 - lift).toFixed(1)} ${x2.toFixed(1)} 109`}
                      stroke={warn}
                      strokeWidth={hi ? 1.5 : 0.8}
                      strokeOpacity={hi ? 0.85 : 0.22}
                      strokeDasharray={hi ? undefined : "3 3"}
                    >
                      <title>{`#${a} ↔ #${b}: ${label}`}</title>
                    </path>
                  );
                })}
              </g>
            )}

            {/* Zero spine */}
            <line
              x1={PAD_X}
              y1={MID_Y}
              x2={VIEW_W - PAD_X}
              y2={MID_Y}
              stroke={muted}
              strokeOpacity={0.5}
              strokeWidth={1}
            />

            {/* 133 Diverging chapter columns */}
            {nodes.map((n) => {
              const x = chX(n.id);
              const [taNeg, enNeg, simCount, isNegTitle] = n.polarity ?? [0, 0, 0, 0];
              const match = matchesEthicsFilter(n, activeFilter, paalFilter);
              const isFocus = n.id === hoveredId || n.id === selectedId;
              const col = palette.paal[n.paalKey];
              const upH = (taNeg / 10) * BAR_MAX;
              const downH = (enNeg / 10) * BAR_MAX;
              const op = match ? (isFocus ? 1 : 0.9) : 0.14;
              const firstSim = n.simileKurals?.[0];

              return (
                <g
                  key={n.id}
                  opacity={op}
                  style={{ cursor: "pointer" }}
                  onPointerEnter={() => onHoverNode(n.id)}
                  onPointerLeave={() => onHoverNode(null)}
                  onClick={() => onSelectNode(n.id, activeFilter === "simile" ? firstSim : undefined)}
                >
                  {/* Upward Tamil negation-stem bar */}
                  {taNeg > 0 && (
                    <line
                      x1={x}
                      y1={MID_Y}
                      x2={x}
                      y2={MID_Y - upH}
                      stroke={col}
                      strokeWidth={isFocus ? 4 : 2.8}
                    />
                  )}
                  {/* Downward English translation negation bar */}
                  {enNeg > 0 && (
                    <line
                      x1={x}
                      y1={MID_Y}
                      x2={x}
                      y2={MID_Y + downH}
                      stroke={muted}
                      strokeOpacity={0.7}
                      strokeWidth={isFocus ? 3.2 : 2}
                    />
                  )}
                  {/* Hollow ring for -ாமை / -ன்மை title chapters */}
                  {isNegTitle === 1 && (
                    <circle
                      cx={x}
                      cy={Math.max(12, MID_Y - upH - 6)}
                      r={3}
                      fill={palette.canvasBg}
                      stroke={warn}
                      strokeWidth={1.4}
                    />
                  )}
                  {/* Diamond pip for Uvamai simile density */}
                  {simCount > 0 && (
                    <polygon
                      points={`${x},${113 - simCount} ${x + 3},${116} ${x},${119 + simCount} ${x - 3},${116}`}
                      fill={simCol}
                    />
                  )}
                  {/* Invisible wider hit zone */}
                  <rect x={x - 3.5} y={6} width={7} height={116} fill="transparent" />
                  <title>
                    {`#${n.id} ${n.tamil} — Tamil neg: ${taNeg}/10, English neg: ${enNeg}/10, Uvamai: ${simCount}${isNegTitle ? ", -ாமை title" : ""}`}
                  </title>
                </g>
              );
            })}

            {/* Axis captions */}
            <text x={PAD_X} y={14} fontSize="9.5" fill={fg} fillOpacity={0.7}>
              Tamil negation stems ↑
            </text>
            <text x={PAD_X} y={108} fontSize="9.5" fill={fg} fillOpacity={0.7}>
              English translation negation ↓ (proxy)
            </text>
            <text x={VIEW_W - PAD_X} y={122} textAnchor="end" fontSize="9.5" fill={simCol}>
              ◇ Uvamai simile density
            </text>
          </svg>
        </div>
      </div>

      {pairsOpen && (
        <div className="thin-scroll max-h-32 overflow-auto rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)]">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="sticky top-0 bg-[var(--glass-bg-strong)] text-[10px] uppercase opacity-80">
              <tr>
                <th className="px-2.5 py-1">Ideal</th>
                <th className="px-2 py-1">Counterpart / Restraint</th>
                <th className="px-2 py-1">Axis</th>
              </tr>
            </thead>
            <tbody>
              {MIRROR_PAIRS.map(([a, b, label]) => {
                const na = nodeById.get(a);
                const nb = nodeById.get(b);
                return (
                  <tr key={`${a}-${b}`} className="border-t border-[var(--glass-border)]">
                    <td className="px-2.5 py-1">
                      <button
                        type="button"
                        onClick={() => onSelectNode(a)}
                        className="focus-ring font-tamil cursor-pointer hover:underline"
                      >
                        #{a} {na?.tamil}
                      </button>
                    </td>
                    <td className="px-2 py-1">
                      <button
                        type="button"
                        onClick={() => onSelectNode(b)}
                        className="focus-ring font-tamil cursor-pointer hover:underline"
                      >
                        #{b} {nb?.tamil}
                      </button>
                    </td>
                    <td className="px-2 py-1 opacity-75">{label}</td>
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
