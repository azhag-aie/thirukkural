"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type {
  AthikaramNode,
  AtlasTab,
  ConceptLink,
  ConcordanceArc,
  EthicsFilter,
  LifeStage,
  PaalKey,
  ProsodyFilter,
  ProsodyIndex,
  RibbonLayer,
  ScholarStyleFilter,
  ThemeId,
} from "@/types/universe";
import IyalArcRibbon from "./IyalArcRibbon";
import AcousticLoom from "./AcousticLoom";
import ScholarSimplex from "./ScholarSimplex";
import EthicsMirror from "./EthicsMirror";

interface AtlasPanelProps {
  activeTab: AtlasTab;
  onChangeTab: (tab: AtlasTab) => void;
  nodes: AthikaramNode[];
  conceptLinks: ConceptLink[];
  lifeStages: LifeStage[];
  concordanceArcs: ConcordanceArc[];
  activeTerms: string[];
  selectedId: number | null;
  hoveredId: number | null;
  ribbonLayer: RibbonLayer;
  activeIyalKey: string | null;
  prosody: ProsodyIndex | null;
  prosodyLoading: boolean;
  prosodyError: string | null;
  onRetryProsody: () => void;
  prosodyFilter: ProsodyFilter;
  scholarFilter: ScholarStyleFilter;
  ethicsFilter: EthicsFilter;
  paalFilter: PaalKey | "all";
  theme: ThemeId;
  reducedMotion: boolean;
  onChangeRibbonLayer: (layer: RibbonLayer) => void;
  onToggleIyal: (iyalKey: string | null) => void;
  onChangeProsodyFilter: (f: ProsodyFilter) => void;
  onChangeScholarFilter: (f: ScholarStyleFilter) => void;
  onChangeEthicsFilter: (f: EthicsFilter) => void;
  onChangePaalFilter: (p: PaalKey | "all") => void;
  onSelectNode: (id: number, kuralNumber?: number) => void;
  onSelectScholarNode: (id: number) => void;
  onHoverNode: (id: number | null) => void;
  onQuickTerm?: (term: string) => void;
  onClose: () => void;
}

const ATLAS_TABS: Array<{ id: AtlasTab; tamil: string; english: string }> = [
  { id: "spine", tamil: "வரிசை", english: "Spine" },
  { id: "prosody", tamil: "ஓசை", english: "Prosody" },
  { id: "scholars", tamil: "உரை", english: "Scholars" },
  { id: "ethics", tamil: "நெறி", english: "Ethics" },
];

export default function AtlasPanel(props: AtlasPanelProps) {
  const { activeTab, onChangeTab, onClose } = props;
  const [hasFocusGroup, setHasFocusGroup] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHasFocusGroup("focusGroup" in HTMLElement.prototype);
  }, []);

  const handleBarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (hasFocusGroup || !barRef.current) return;
    const btns = [...barRef.current.querySelectorAll<HTMLButtonElement>("button")];
    const cur = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (cur === -1) return;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (cur + 1) % btns.length;
    else if (e.key === "ArrowLeft") next = (cur - 1 + btns.length) % btns.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = btns.length - 1;
    if (next == null) return;
    e.preventDefault();
    setActiveIdx(next);
    btns[next].focus();
  };

  return (
    <section
      aria-label="Thirukkural Atlas visualizations"
      className="glass-panel-strong pointer-events-auto flex w-full max-w-5xl flex-col gap-2 rounded-2xl px-3 py-2 text-xs sm:px-4"
    >
      {/* Unified 4-tab toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--glass-border)] pb-1.5">
        <div
          ref={barRef}
          role="toolbar"
          aria-label="Atlas tabs"
          onKeyDown={handleBarKeyDown}
          onFocusCapture={(e) => {
            if (hasFocusGroup || !barRef.current || !(e.target instanceof HTMLButtonElement)) return;
            const btns = [...barRef.current.querySelectorAll<HTMLButtonElement>("button")];
            const idx = btns.indexOf(e.target);
            if (idx !== -1) setActiveIdx(idx);
          }}
          className="flex flex-wrap items-center gap-1"
          {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}
        >
          {ATLAS_TABS.map((t, idx) => (
            <button
              key={t.id}
              type="button"
              tabIndex={hasFocusGroup ? undefined : activeIdx === idx ? 0 : -1}
              aria-pressed={activeTab === t.id}
              onClick={() => onChangeTab(t.id)}
              className="focus-ring inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--glass-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--surface-hover)] aria-[pressed=true]:border-[var(--accent)] aria-[pressed=true]:bg-[var(--accent)] aria-[pressed=true]:font-semibold aria-[pressed=true]:text-[var(--on-accent)] sm:min-h-8"
            >
              <span className="font-tamil">{t.tamil}</span>
              <span className="hidden opacity-80 sm:inline">{t.english}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Thirukkural Atlas"
          className="focus-ring flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--glass-border)] hover:bg-[var(--surface-hover)] sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Render only active tab so inactive panels cost zero layout/paint */}
      {activeTab === "spine" && (
        <IyalArcRibbon
          embedded
          nodes={props.nodes}
          conceptLinks={props.conceptLinks}
          lifeStages={props.lifeStages}
          concordanceArcs={props.concordanceArcs}
          activeTerms={props.activeTerms}
          selectedId={props.selectedId}
          hoveredId={props.hoveredId}
          activeLayer={props.ribbonLayer}
          activeIyalKey={props.activeIyalKey}
          theme={props.theme}
          reducedMotion={props.reducedMotion}
          onChangeLayer={props.onChangeRibbonLayer}
          onToggleIyal={props.onToggleIyal}
          onSelectNode={props.onSelectNode}
          onHoverNode={props.onHoverNode}
          onQuickTerm={props.onQuickTerm}
          onClose={onClose}
        />
      )}

      {activeTab === "prosody" && (
        <AcousticLoom
          nodes={props.nodes}
          prosody={props.prosody}
          loading={props.prosodyLoading}
          error={props.prosodyError}
          onRetry={props.onRetryProsody}
          activeFilter={props.prosodyFilter}
          selectedId={props.selectedId}
          hoveredId={props.hoveredId}
          theme={props.theme}
          reducedMotion={props.reducedMotion}
          onChangeFilter={props.onChangeProsodyFilter}
          onSelectKural={(cid, kn) => props.onSelectNode(cid, kn)}
          onHoverNode={props.onHoverNode}
        />
      )}

      {activeTab === "scholars" && (
        <ScholarSimplex
          nodes={props.nodes}
          activeFilter={props.scholarFilter}
          paalFilter={props.paalFilter}
          selectedId={props.selectedId}
          hoveredId={props.hoveredId}
          theme={props.theme}
          onChangeFilter={props.onChangeScholarFilter}
          onChangePaalFilter={props.onChangePaalFilter}
          onSelectScholarNode={props.onSelectScholarNode}
          onHoverNode={props.onHoverNode}
        />
      )}

      {activeTab === "ethics" && (
        <EthicsMirror
          nodes={props.nodes}
          activeFilter={props.ethicsFilter}
          paalFilter={props.paalFilter}
          selectedId={props.selectedId}
          hoveredId={props.hoveredId}
          theme={props.theme}
          onChangeFilter={props.onChangeEthicsFilter}
          onChangePaalFilter={props.onChangePaalFilter}
          onSelectNode={props.onSelectNode}
          onHoverNode={props.onHoverNode}
        />
      )}
    </section>
  );
}
