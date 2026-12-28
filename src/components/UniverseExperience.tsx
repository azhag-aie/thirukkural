"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import rawIndex from "@/data/universe-index.json";
import type {
  LifeStageId,
  MotifId,
  ThemeId,
  UniverseIndex,
  ViewMode,
  VirtueId,
} from "@/types/universe";
import { isChapterDetached } from "@/components/scene/NodesAndLinks";
import UniverseCanvas from "@/components/scene/UniverseCanvas";
import TopBar from "@/components/hud/TopBar";
import MoodBar from "@/components/hud/MoodBar";
import ModeDock from "@/components/hud/ModeDock";
import NodeTooltip from "@/components/hud/NodeTooltip";
import KuralDrawer, { type ConnectedChapter } from "@/components/hud/KuralDrawer";
import type { MoodId, MoodPreset } from "@/lib/moods";

const UNIVERSE_DATA = rawIndex as unknown as UniverseIndex;

export default function UniverseExperience() {
  const [mode, setMode] = useState<ViewMode>("universe");
  const [theme, setTheme] = useState<ThemeId>("cosmic-dark");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [highlightKural, setHighlightKural] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [previewNodeId, setPreviewNodeId] = useState<number | null>(null);
  const [activeLifeStage, setActiveLifeStage] = useState<LifeStageId | null>(null);
  const [disabledVirtues, setDisabledVirtues] = useState<Set<VirtueId>>(() => new Set());
  const [activeMotif, setActiveMotif] = useState<MotifId | null>(null);
  const [activeMood, setActiveMood] = useState<MoodId | null>(null);
  const [moodHighlightIds, setMoodHighlightIds] = useState<Set<number> | null>(null);
  const [trailIds, setTrailIds] = useState<number[]>([]);
  const [lanternMode, setLanternMode] = useState(false);
  const [searchHighlightIds, setSearchHighlightIds] = useState<Set<number> | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const hoverCardRef = useRef<HTMLDivElement | null>(null);
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const pointerInCardRef = useRef(false);

  const clearHoverLeaveTimer = useCallback(() => {
    if (hoverLeaveTimerRef.current != null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  }, []);

  const schedulePreviewClose = useCallback(() => {
    clearHoverLeaveTimer();
    hoverLeaveTimerRef.current = window.setTimeout(() => {
      if (!pointerInCardRef.current) {
        setPreviewNodeId(null);
      }
      hoverLeaveTimerRef.current = null;
    }, 250);
  }, [clearHoverLeaveTimer]);

  const handleHoverNode = useCallback(
    (id: number | null) => {
      setHoveredId(id);
      if (id != null) {
        clearHoverLeaveTimer();
        setPreviewNodeId(id);
      } else {
        schedulePreviewClose();
      }
    },
    [clearHoverLeaveTimer, schedulePreviewClose]
  );

  const handleCardPointerEnter = useCallback(() => {
    pointerInCardRef.current = true;
    clearHoverLeaveTimer();
  }, [clearHoverLeaveTimer]);

  const handleCardPointerLeave = useCallback(() => {
    pointerInCardRef.current = false;
    schedulePreviewClose();
  }, [schedulePreviewClose]);

  const handleDismissPreview = useCallback(() => {
    clearHoverLeaveTimer();
    pointerInCardRef.current = false;
    setHoveredId(null);
    setPreviewNodeId(null);
  }, [clearHoverLeaveTimer]);

  useEffect(() => () => clearHoverLeaveTimer(), [clearHoverLeaveTimer]);

  // Sync theme to document root for CSS variables
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Honor ?chapter=<1..133> deep link from static SEO chapter pages
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const chParam = Number(params.get("chapter"));
    if (Number.isInteger(chParam) && chParam >= 1 && chParam <= 133) {
      setSelectedId(chParam);
      setTrailIds([chParam]);
    }
  }, []);

  // Respect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Keyboard shortcuts: 1-4 switch modes, Escape closes drawer/motif, / focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";

      if (e.key === "Escape") {
        if (previewNodeId != null) {
          handleDismissPreview();
        } else if (lanternMode) {
          setLanternMode(false);
        } else if (selectedId != null) {
          setSelectedId(null);
          setHighlightKural(null);
        } else if (activeMotif != null) {
          setActiveMotif(null);
        } else if (activeLifeStage != null) {
          setActiveLifeStage(null);
        }
        return;
      }

      if (inInput) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "1") setMode("universe");
      else if (e.key === "2") setMode("helix");
      else if (e.key === "3") setMode("gravity");
      else if (e.key === "4") setMode("ullurai");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewNodeId, handleDismissPreview, lanternMode, selectedId, activeMotif, activeLifeStage]);

  const nodeById = useMemo(
    () => new Map(UNIVERSE_DATA.nodes.map((n) => [n.id, n])),
    []
  );

  const selectedNode = selectedId != null ? nodeById.get(selectedId) ?? null : null;
  const previewNode =
    previewNodeId != null && previewNodeId !== selectedId
      ? nodeById.get(previewNodeId) ?? null
      : null;

  // Connected neighbor chapters for Star-to-Star Hopping inside KuralDrawer
  const connectedChapters = useMemo<ConnectedChapter[]>(() => {
    if (selectedId == null) return [];
    const seen = new Map<number, Set<string>>();
    for (const l of UNIVERSE_DATA.conceptLinks) {
      if (l.source === selectedId) {
        if (!seen.has(l.target)) seen.set(l.target, new Set());
        l.concepts.forEach((c) => seen.get(l.target)!.add(c));
      } else if (l.target === selectedId) {
        if (!seen.has(l.source)) seen.set(l.source, new Set());
        l.concepts.forEach((c) => seen.get(l.source)!.add(c));
      }
    }
    const list: ConnectedChapter[] = [];
    for (const [cid, concepts] of seen.entries()) {
      const n = nodeById.get(cid);
      if (!n) continue;
      list.push({
        id: n.id,
        tamil: n.tamil,
        english: n.english,
        paalKey: n.paalKey,
        sharedConcepts: [...concepts],
      });
    }
    return list.slice(0, 6);
  }, [selectedId, nodeById]);

  // Live destabilization count for Gravity Wells mode
  const { detachedCount, totalDependents } = useMemo(() => {
    const virtueChapterSet = new Set(UNIVERSE_DATA.gravityWells.map((w) => w.chapterId));
    let total = 0;
    let detached = 0;
    for (const n of UNIVERSE_DATA.nodes) {
      if (virtueChapterSet.has(n.id)) continue;
      total += 1;
      if (isChapterDetached(n.dependencies, disabledVirtues)) {
        detached += 1;
      }
    }
    return { detachedCount: detached, totalDependents: total };
  }, [disabledVirtues]);

  const pushTrail = useCallback((id: number) => {
    setTrailIds((prev) => {
      if (prev[prev.length - 1] === id) return prev;
      return [...prev.filter((x) => x !== id), id].slice(-8);
    });
  }, []);

  const handleSelectNode = useCallback(
    (id: number) => {
      handleDismissPreview();
      setSelectedId(id);
      setHighlightKural(null);
      pushTrail(id);
    },
    [handleDismissPreview, pushTrail]
  );

  const handleSelectSearchResult = useCallback(
    (chapterId: number, kuralNumber?: number) => {
      setSelectedId(chapterId);
      setHighlightKural(kuralNumber ?? null);
      pushTrail(chapterId);
    },
    [pushTrail]
  );

  const handleSelectMood = useCallback(
    (mood: MoodPreset | null) => {
      if (!mood) {
        setActiveMood(null);
        setMoodHighlightIds(null);
        return;
      }
      setActiveMood(mood.id);
      setMoodHighlightIds(new Set(mood.chapterIds));
      setSelectedId(mood.bestChapterId);
      setHighlightKural(mood.bestKural);
      pushTrail(mood.bestChapterId);
    },
    [pushTrail]
  );

  const handleToggleVirtue = useCallback((id: VirtueId) => {
    setDisabledVirtues((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleChangeMode = useCallback((m: ViewMode) => {
    setMode(m);
    handleDismissPreview();
  }, [handleDismissPreview]);

  const handleResetCamera = useCallback(() => {
    handleDismissPreview();
    setLanternMode(false);
    setSelectedId(null);
    setHighlightKural(null);
    setTrailIds([]);
    setActiveMood(null);
    setMoodHighlightIds(null);
    setResetSignal((s) => s + 1);
  }, [handleDismissPreview]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden">
      {/* Persistent WebGL Canvas — NEVER unmounts across mode switches */}
      <UniverseCanvas
        data={UNIVERSE_DATA}
        mode={mode}
        theme={theme}
        selectedId={selectedId}
        hoveredId={hoveredId}
        previewNodeId={previewNodeId}
        connectedChapters={connectedChapters}
        hoverCardRef={hoverCardRef}
        activeLifeStage={activeLifeStage}
        disabledVirtues={disabledVirtues}
        activeMotif={activeMotif}
        searchHighlightIds={searchHighlightIds}
        moodHighlightIds={moodHighlightIds}
        trailIds={trailIds}
        lanternMode={lanternMode}
        selectedKural={highlightKural}
        resetSignal={resetSignal}
        reducedMotion={reducedMotion}
        onSelectNode={handleSelectNode}
        onSelectKural={setHighlightKural}
        onHoverNode={handleHoverNode}
        onSelectMotif={setActiveMotif}
      />

      <TopBar
        nodes={UNIVERSE_DATA.nodes}
        theme={theme}
        onChangeTheme={setTheme}
        onResetCamera={handleResetCamera}
        onSelectSearchResult={handleSelectSearchResult}
        onSearchHighlight={setSearchHighlightIds}
        searchInputRef={searchInputRef}
      />

      <div className={selectedId != null ? "hidden md:block" : "block"}>
        <MoodBar
          activeMood={activeMood}
          onSelectMood={handleSelectMood}
        />
      </div>

      <ModeDock
        mode={mode}
        onChangeMode={handleChangeMode}
        lifeStages={UNIVERSE_DATA.lifeStages}
        activeLifeStage={activeLifeStage}
        onSelectLifeStage={setActiveLifeStage}
        gravityWells={UNIVERSE_DATA.gravityWells}
        disabledVirtues={disabledVirtues}
        onToggleVirtue={handleToggleVirtue}
        detachedCount={detachedCount}
        totalDependents={totalDependents}
        ulluraiMotifs={UNIVERSE_DATA.ulluraiMotifs}
        activeMotif={activeMotif}
        drawerOpen={selectedId != null}
        onSelectMotif={setActiveMotif}
        onOpenFirstMotifChapter={handleSelectNode}
      />

      <NodeTooltip
        ref={hoverCardRef}
        node={lanternMode ? null : previewNode}
        theme={theme}
        onOpenChapter={handleSelectNode}
        onDismiss={handleDismissPreview}
        onPointerEnter={handleCardPointerEnter}
        onPointerLeave={handleCardPointerLeave}
      />

      <KuralDrawer
        node={selectedNode}
        highlightKural={highlightKural}
        connectedChapters={connectedChapters}
        trailCount={trailIds.length}
        lanternMode={lanternMode}
        onToggleLanternMode={() => {
          setLanternMode((prev) => {
            const next = !prev;
            if (next && selectedNode && highlightKural == null) {
              setHighlightKural(selectedNode.kuralStart);
            }
            return next;
          });
        }}
        onSelectKural={setHighlightKural}
        theme={theme}
        onClose={() => {
          setLanternMode(false);
          setSelectedId(null);
          setHighlightKural(null);
        }}
        onNavigateChapter={handleSelectNode}
      />
    </main>
  );
}
