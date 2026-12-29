"use client";

import { useMemo, useState } from "react";
import { Table2 } from "lucide-react";
import type {
  AthikaramNode,
  PaalKey,
  ScholarStyleFilter,
  ThemeId,
} from "@/types/universe";
import { THEMES } from "@/lib/themes";
import {
  DEFAULT_SIMPLEX_VERTICES,
  SIMPLEX_ZOOM,
  computePaalCentroids,
  getVoiceMargin,
  isNearTie,
  matchesScholarFilter,
  projectTernaryPoint,
} from "@/lib/scholar-simplex";

interface ScholarSimplexProps {
  nodes: AthikaramNode[];
  activeFilter: ScholarStyleFilter;
  paalFilter: PaalKey | "all";
  selectedId: number | null;
  hoveredId: number | null;
  theme: ThemeId;
  onChangeFilter: (f: ScholarStyleFilter) => void;
  onChangePaalFilter: (p: PaalKey | "all") => void;
  onSelectScholarNode: (id: number) => void;
  onHoverNode: (id: number | null) => void;
}

const STYLE_FILTERS: Array<{ id: ScholarStyleFilter; label: string }> = [
  { id: "all", label: "All (133)" },
  { id: "ties", label: "Near ties <1.5%" },
  { id: "mvParen", label: "MV gloss '('" },
  { id: "spQuestion", label: "SP asks '?'" },
  { id: "klLead", label: "KL leads" },
];

const PAAL_FILTERS: Array<{ id: PaalKey | "all"; label: string }> = [
  { id: "all", label: "All Paal" },
  { id: "aram", label: "Aram" },
  { id: "porul", label: "Porul" },
  { id: "inbam", label: "Inbam" },
];

export default function ScholarSimplex({
  nodes,
  activeFilter,
  paalFilter,
  selectedId,
  hoveredId,
  theme,
  onChangeFilter,
  onChangePaalFilter,
  onSelectScholarNode,
  onHoverNode,
}: ScholarSimplexProps) {
  const palette = THEMES[theme];
  const [tableOpen, setTableOpen] = useState(false);
  const V = DEFAULT_SIMPLEX_VERTICES;

  const centroids = useMemo(() => computePaalCentroids(nodes), [nodes]);
  const projected = useMemo(
    () =>
      nodes.map((n) => {
        const share = n.voiceShare ?? { mv: 1 / 3, kl: 1 / 3, sp: 1 / 3 };
        return {
          node: n,
          share,
          pt: projectTernaryPoint(share, SIMPLEX_ZOOM, V),
          tie: isNearTie(share),
          margin: getVoiceMargin(share),
          mvParen: (n.styleCounts?.p[0] ?? 0) > 0,
          spQ: (n.styleCounts?.q[2] ?? 0) > 0,
          match: matchesScholarFilter(n, activeFilter, paalFilter),
        };
      }),
    [nodes, activeFilter, paalFilter, V]
  );

  const matchCount = projected.filter((x) => x.match).length;
  const focusNode = projected.find((x) => x.node.id === (hoveredId ?? selectedId)) ?? projected[71];
  const outliers = useMemo(
    () =>
      [...projected]
        .sort((a, b) => b.margin - a.margin)
        .slice(0, 8),
    [projected]
  );

  // Inner reference triangle showing ±1.5% margin band around equal 33.3%
  const tieBand = useMemo(() => {
    const samples: Array<{ mv: number; kl: number; sp: number }> = [
      { mv: 0.348, kl: 0.326, sp: 0.326 },
      { mv: 0.326, kl: 0.348, sp: 0.326 },
      { mv: 0.326, kl: 0.326, sp: 0.348 },
    ];
    return samples
      .map((s) => projectTernaryPoint(s, SIMPLEX_ZOOM, V))
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
  }, [V]);

  const fg = palette.isLight ? "#0f172a" : "#f1f5f9";
  const muted = palette.isLight ? "#475569" : "#94a3b8";

  const centroidPts = centroids.map((c) => ({
    ...c,
    pt: projectTernaryPoint(c.share, SIMPLEX_ZOOM, V),
  }));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div role="group" aria-label="Scholar style filter" className="flex flex-wrap items-center gap-1">
          {STYLE_FILTERS.map((f) => (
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
          {PAAL_FILTERS.map((pf) => (
            <button
              key={pf.id}
              type="button"
              aria-pressed={paalFilter === pf.id}
              onClick={() => onChangePaalFilter(pf.id)}
              className="focus-ring inline-flex min-h-9 cursor-pointer items-center whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2 text-[11px] hover:bg-[var(--surface-hover)] aria-[pressed=true]:bg-[var(--surface-hover)] aria-[pressed=true]:font-semibold aria-[pressed=true]:ring-1 aria-[pressed=true]:ring-[var(--accent)] sm:min-h-8"
            >
              {pf.label}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={tableOpen}
            onClick={() => setTableOpen((v) => !v)}
            className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2 text-[11px] font-medium hover:bg-[var(--surface-hover)] sm:min-h-8"
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Outliers</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[260px_1fr]">
        <svg
          viewBox="0 0 340 286"
          className="mx-auto h-[156px] w-[190px] sm:h-[168px] sm:w-[215px]"
          aria-label="Zoomed 3.2x equilateral ternary simplex comparing Mu.Va., Kalaignar, and Solomon Pappaiah commentary lengths"
        >
          {/* Outer simplex */}
          <polygon
            points={`${V.mv.x},${V.mv.y} ${V.kl.x},${V.kl.y} ${V.sp.x},${V.sp.y}`}
            fill={palette.isLight ? "rgba(15,23,42,0.03)" : "rgba(255,255,255,0.03)"}
            stroke={muted}
            strokeOpacity={0.5}
            strokeWidth={1.2}
          />
          {/* Inner 1.5% near-tie band */}
          <polygon
            points={tieBand}
            fill="none"
            stroke={muted}
            strokeDasharray="3 3"
            strokeOpacity={0.55}
            strokeWidth={1}
          />
          {/* Paal centroid drift vector Aram -> Porul -> Inbam */}
          <polyline
            points={centroidPts.map((c) => `${c.pt.x.toFixed(1)},${c.pt.y.toFixed(1)}`).join(" ")}
            fill="none"
            stroke={fg}
            strokeOpacity={0.45}
            strokeWidth={1.4}
            strokeDasharray="2 2"
          />
          {projected.map(({ node, pt, tie, mvParen, spQ, match }) => {
            const fill = palette.paal[node.paalKey];
            const isSel = node.id === selectedId || node.id === hoveredId;
            const op = match ? (isSel ? 1 : 0.85) : 0.14;
            const r = isSel ? 5.6 : 3.7;
            return (
              <g
                key={node.id}
                opacity={op}
                style={{ cursor: "pointer" }}
                onPointerEnter={() => onHoverNode(node.id)}
                onPointerLeave={() => onHoverNode(null)}
                onClick={() => onSelectScholarNode(node.id)}
              >
                {mvParen ? (
                  <polygon
                    points={`${pt.x},${pt.y - r} ${pt.x + r},${pt.y + r * 0.85} ${pt.x - r},${pt.y + r * 0.85}`}
                    fill={tie ? "none" : fill}
                    stroke={isSel ? fg : fill}
                    strokeWidth={tie ? 1.5 : isSel ? 1.5 : 0.7}
                  />
                ) : spQ ? (
                  <polygon
                    points={`${pt.x},${pt.y - r} ${pt.x + r},${pt.y} ${pt.x},${pt.y + r} ${pt.x - r},${pt.y}`}
                    fill={tie ? "none" : fill}
                    stroke={isSel ? fg : fill}
                    strokeWidth={tie ? 1.5 : isSel ? 1.5 : 0.7}
                  />
                ) : (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={r}
                    fill={tie ? "none" : fill}
                    stroke={isSel ? fg : fill}
                    strokeWidth={tie ? 1.5 : isSel ? 1.5 : 0.7}
                  />
                )}
              </g>
            );
          })}

          {/* Centroid markers */}
          {centroidPts.map((c) => (
            <circle
              key={`cent-${c.paalKey}`}
              cx={c.pt.x}
              cy={c.pt.y}
              r={5}
              fill={palette.paal[c.paalKey]}
              stroke={fg}
              strokeWidth={1.6}
              pointerEvents="none"
            />
          ))}

          {/* Vertex labels */}
          <text x={V.mv.x} y={14} textAnchor="middle" fontSize="11" fontWeight="700" fill={fg} fontFamily="Noto Serif Tamil, system-ui, serif">
            மு.வ. (0/25 Inbam wins)
          </text>
          <text x={V.kl.x} y={282} textAnchor="start" fontSize="11" fontWeight="700" fill={fg} fontFamily="Noto Serif Tamil, system-ui, serif">
            கலைஞர்
          </text>
          <text x={V.sp.x} y={282} textAnchor="end" fontSize="11" fontWeight="700" fill={fg} fontFamily="Noto Serif Tamil, system-ui, serif">
            பாப்பையா (18/25 Inbam)
          </text>
        </svg>

        <div className="flex flex-col gap-1.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {matchCount}/133 chapters shown
            </span>
            <span className="opacity-65">
              Zoomed {SIMPLEX_ZOOM}× around 33/33/33% center
            </span>
          </div>

          {matchCount === 0 && (
            <p className="rounded-lg border border-[var(--glass-border)] bg-[var(--surface-inner)] px-2.5 py-1.5 text-[var(--warning-text)]">
              {paalFilter === "inbam" && activeFilter === "mvParen"
                ? "0 chapters in Inbam carry Mu.Va. parenthetical glosses."
                : "0 chapters match this filter."}
            </p>
          )}

          {focusNode && (
            <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)] p-2 leading-relaxed">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-tamil font-bold">
                  #{focusNode.node.id} {focusNode.node.tamil}
                </span>
                <span className="tabular-nums opacity-75">
                  margin {(focusNode.margin * 100).toFixed(1)}%
                  {focusNode.tie ? " (near tie)" : ""}
                </span>
              </div>
              <p className="tabular-nums opacity-85">
                MV {(focusNode.share.mv * 100).toFixed(1)}% · KL {(focusNode.share.kl * 100).toFixed(1)}% · SP {(focusNode.share.sp * 100).toFixed(1)}%
              </p>
              {focusNode.node.styleCounts && (
                <p className="opacity-75">
                  Gloss &apos;(&apos;: MV {focusNode.node.styleCounts.p[0]} / KL {focusNode.node.styleCounts.p[1]} / SP {focusNode.node.styleCounts.p[2]} · Questions &apos;?&apos;: MV {focusNode.node.styleCounts.q[0]} / KL {focusNode.node.styleCounts.q[1]} / SP {focusNode.node.styleCounts.q[2]}
                </p>
              )}
              <button
                type="button"
                onClick={() => onSelectScholarNode(focusNode.node.id)}
                className="focus-ring mt-1 inline-flex cursor-pointer items-center rounded-lg border border-[var(--glass-border)] px-2 py-0.5 font-semibold hover:bg-[var(--surface-hover)]"
              >
                Compare all 3 scholars →
              </button>
            </div>
          )}

          <p className="opacity-65">
            Shapes: △ MV gloss · ◇ SP question · ○ standard · hollow = &lt;1.5% tie · large rings = Paal centroids.
          </p>
        </div>
      </div>

      {tableOpen && (
        <div className="thin-scroll max-h-32 overflow-auto rounded-xl border border-[var(--glass-border)] bg-[var(--surface-inner)]">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="sticky top-0 bg-[var(--glass-bg-strong)] text-[10px] uppercase opacity-80">
              <tr>
                <th className="px-2.5 py-1">Chapter</th>
                <th className="px-2 py-1 text-right">MV</th>
                <th className="px-2 py-1 text-right">KL</th>
                <th className="px-2 py-1 text-right">SP</th>
                <th className="px-2 py-1 text-right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {outliers.map((row) => (
                <tr key={row.node.id} className="border-t border-[var(--glass-border)]">
                  <td className="px-2.5 py-1">
                    <button
                      type="button"
                      onClick={() => onSelectScholarNode(row.node.id)}
                      className="focus-ring font-tamil cursor-pointer hover:underline"
                    >
                      #{row.node.id} {row.node.tamil}
                    </button>
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums">{(row.share.mv * 100).toFixed(1)}%</td>
                  <td className="px-2 py-1 text-right tabular-nums">{(row.share.kl * 100).toFixed(1)}%</td>
                  <td className="px-2 py-1 text-right tabular-nums">{(row.share.sp * 100).toFixed(1)}%</td>
                  <td className="px-2 py-1 text-right tabular-nums font-semibold">
                    {(row.margin * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
