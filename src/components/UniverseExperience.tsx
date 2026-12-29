"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import rawIndex from "@/data/universe-index.json";
import type {
  ConcordanceArc,
  ConcordanceIndex,
  ConcordanceTermMeta,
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
import { dataUrl } from "@/lib/paths";

const UNIVERSE_DATA = rawIndex as unknown as UniverseIndex;
const TOKEN_PUNCT_RE = /[.,;?!:"'()\[\]{}\u200B-\u200D\uFEFF]/g;
const MAX_CONCORDANCE_ARCS = 36;
let concordanceCache: ConcordanceIndex | null = null;
let concordancePromise: Promise<ConcordanceIndex> | null = null;

function fetchConcordance(): Promise<ConcordanceIndex> {
  if (concordanceCache) return Promise.resolve(concordanceCache);
  if (concordancePromise) return concordancePromise;
  concordancePromise = fetch(dataUrl("/data/concordance-index.json"))
    .then((res) => {
      if (!res.ok) throw new Error("Failed to load concordance index");
      return res.json() as Promise<ConcordanceIndex>;
    })
    .then((json) => {
      concordanceCache = json;
      return json;
    })
    .catch((err) => {
      concordancePromise = null;
      throw err;
    });
  return concordancePromise;
}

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
  const [concordance, setConcordance] = useState<ConcordanceIndex | null>(concordanceCache);
  const [activeTerms, setActiveTerms] = useState<string[]>([]);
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

  // Lazy-fetch compact concordance shard during browser idle time (or immediately when drawer opens)
  useEffect(() => {
    if (concordance) return;
    let cancelled = false;
    const load = () => {
      fetchConcordance()
        .then((data) => {
          if (!cancelled) setConcordance(data);
        })
        .catch(() => {
          // Graceful fallback: Seer words stay non-interactive text if shard fails
        });
    };
    if (selectedId != null) {
      load();
      return () => {
        cancelled = true;
      };
    }
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(load, { timeout: 2200 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(load, 1400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [concordance, selectedId]);

  // Keyboard shortcuts: 1-4 switch modes, Escape closes layers in priority order, / focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";

      if (e.key === "Escape") {
        if (previewNodeId != null) {
          handleDismissPreview();
        } else if (activeTerms.length > 0) {
          setActiveTerms([]);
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
  }, [previewNodeId, handleDismissPreview, activeTerms.length, lanternMode, selectedId, activeMotif, activeLifeStage]);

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

  const resolveTermKey = useCallback(
    (rawToken: string): string | null => {
      if (!concordance) return null;
      const cleaned = rawToken.replace(TOKEN_PUNCT_RE, "").trim();
      if (!cleaned) return null;
      if (concordance.terms[cleaned]) return cleaned;
      return concordance.aliases[cleaned] ?? null;
    },
    [concordance]
  );

  const getTermMeta = useCallback(
    (key: string): ConcordanceTermMeta | null => {
      if (!concordance) return null;
      const entry = concordance.terms[key];
      if (!entry) return null;
      const chs = new Set<number>();
      for (const kn of entry.k) chs.add(Math.ceil(kn / 10));
      return {
        key,
        kuralCount: entry.k.length,
        chapterCount: chs.size,
        basis: entry.b,
      };
    },
    [concordance]
  );

  // Derive concordance highlight sets, A×B intersection, and curved Bézier ray arcs
  const {
    concordanceHighlightIds,
    concordanceIntersectionIds,
    concordanceSecondaryIds,
    concordanceSharedKurals,
    concordanceArcs,
    concordanceMatchChapters,
    firstMatchKuralByChapter,
    concordanceSummary,
  } = useMemo(() => {
    const empty = {
      concordanceHighlightIds: null as Set<number> | null,
      concordanceIntersectionIds: null as Set<number> | null,
      concordanceSecondaryIds: null as Set<number> | null,
      concordanceSharedKurals: [] as number[],
      concordanceArcs: [] as ConcordanceArc[],
      concordanceMatchChapters: [] as number[],
      firstMatchKuralByChapter: new Map<number, number>(),
      concordanceSummary: null as {
        terms: ConcordanceTermMeta[];
        chapterCount: number;
        kuralCount: number;
        sharedChapterCount: number;
        sharedKuralCount: number;
      } | null,
    };
    if (!concordance || activeTerms.length === 0) return empty;

    const termA = activeTerms[0];
    const termB = activeTerms[1];
    const entryA = concordance.terms[termA];
    if (!entryA) return empty;
    const entryB = termB ? concordance.terms[termB] : undefined;

    const kSetA = new Set<number>(entryA.k);
    const chHitsA = new Map<number, number>();
    const firstKural = new Map<number, number>();
    for (const kn of entryA.k) {
      const cid = Math.ceil(kn / 10);
      chHitsA.set(cid, (chHitsA.get(cid) ?? 0) + 1);
      if (!firstKural.has(cid)) firstKural.set(cid, kn);
    }

    const chHitsB = new Map<number, number>();
    const kSetB = new Set<number>();
    if (entryB) {
      for (const kn of entryB.k) {
        kSetB.add(kn);
        const cid = Math.ceil(kn / 10);
        chHitsB.set(cid, (chHitsB.get(cid) ?? 0) + 1);
        if (!firstKural.has(cid)) firstKural.set(cid, kn);
      }
    }

    const union = new Set<number>([...chHitsA.keys(), ...chHitsB.keys()]);
    const intersection = entryB
      ? new Set<number>([...chHitsA.keys()].filter((cid) => chHitsB.has(cid)))
      : null;
    const secondaryOnly = entryB
      ? new Set<number>([...chHitsB.keys()].filter((cid) => !chHitsA.has(cid)))
      : null;

    const sharedKurals: number[] = [];
    if (entryB) {
      for (const kn of entryA.k) {
        if (kSetB.has(kn)) {
          sharedKurals.push(kn);
          // Prefer jumping to shared verse inside intersection chapters
          firstKural.set(Math.ceil(kn / 10), kn);
        }
      }
    }

    // Choose anchor: active drawer chapter if it matches, else highest-hit chapter (preferring intersection)
    const totalHits = (cid: number) => (chHitsA.get(cid) ?? 0) + (chHitsB.get(cid) ?? 0);
    const candidates =
      intersection && intersection.size > 0 ? [...intersection] : [...union];
    let anchor = candidates[0];
    if (selectedId != null && union.has(selectedId)) {
      anchor = selectedId;
    } else if (candidates.length > 0) {
      candidates.sort((a, b) => totalHits(b) - totalHits(a) || a - b);
      anchor = candidates[0];
    }

    const anchorPaal = nodeById.get(anchor)?.paalKey;
    const targets = [...union]
      .filter((cid) => cid !== anchor)
      .sort((a, b) => {
        const aBoth = intersection?.has(a) ? 1 : 0;
        const bBoth = intersection?.has(b) ? 1 : 0;
        if (bBoth !== aBoth) return bBoth - aBoth;
        const aCross = nodeById.get(a)?.paalKey !== anchorPaal ? 1 : 0;
        const bCross = nodeById.get(b)?.paalKey !== anchorPaal ? 1 : 0;
        if (bCross !== aCross) return bCross - aCross;
        return totalHits(b) - totalHits(a) || a - b;
      })
      .slice(0, MAX_CONCORDANCE_ARCS);

    const arcs: ConcordanceArc[] = targets.map((target) => ({
      source: anchor,
      target,
      kind:
        intersection?.has(target)
          ? "both"
          : secondaryOnly?.has(target)
            ? "secondary"
            : "primary",
    }));

    const matchChapters = (intersection && intersection.size > 0 ? [...intersection] : [...union]).sort(
      (a, b) => a - b
    );

    const termsMeta: ConcordanceTermMeta[] = [
      { key: termA, kuralCount: entryA.k.length, chapterCount: chHitsA.size, basis: entryA.b },
    ];
    if (entryB && termB) {
      termsMeta.push({
        key: termB,
        kuralCount: entryB.k.length,
        chapterCount: chHitsB.size,
        basis: entryB.b,
      });
    }

    const unionKurals = new Set<number>([...kSetA, ...kSetB]);
    return {
      concordanceHighlightIds: union,
      concordanceIntersectionIds: intersection,
      concordanceSecondaryIds: secondaryOnly,
      concordanceSharedKurals: sharedKurals,
      concordanceArcs: arcs,
      concordanceMatchChapters: matchChapters,
      firstMatchKuralByChapter: firstKural,
      concordanceSummary: {
        terms: termsMeta,
        chapterCount: union.size,
        kuralCount: unionKurals.size,
        sharedChapterCount: intersection?.size ?? 0,
        sharedKuralCount: sharedKurals.length,
      },
    };
  }, [concordance, activeTerms, selectedId, nodeById]);

  const handleToggleTerm = useCallback((canonicalKey: string) => {
    setActiveTerms((prev) => {
      if (prev.includes(canonicalKey)) {
        return prev.filter((k) => k !== canonicalKey);
      }
      if (prev.length < 2) return [...prev, canonicalKey];
      return [prev[0], canonicalKey];
    });
  }, []);

  const pushTrail = useCallback((id: number) => {
    setTrailIds((prev) => {
      if (prev[prev.length - 1] === id) return prev;
      return [...prev.filter((x) => x !== id), id].slice(-8);
    });
  }, []);

  const handleJumpConcordanceMatch = useCallback(
    (dir: 1 | -1) => {
      if (concordanceMatchChapters.length === 0) return;
      const curIdx = selectedId != null ? concordanceMatchChapters.indexOf(selectedId) : -1;
      const nextIdx =
        curIdx === -1
          ? dir === 1
            ? 0
            : concordanceMatchChapters.length - 1
          : (curIdx + dir + concordanceMatchChapters.length) % concordanceMatchChapters.length;
      const nextCh = concordanceMatchChapters[nextIdx];
      handleDismissPreview();
      setSelectedId(nextCh);
      setHighlightKural(firstMatchKuralByChapter.get(nextCh) ?? null);
      pushTrail(nextCh);
    },
    [concordanceMatchChapters, selectedId, handleDismissPreview, firstMatchKuralByChapter, pushTrail]
  );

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

  const handleSelectNode = useCallback(
    (id: number, kuralNumber?: number) => {
      handleDismissPreview();
      setSelectedId(id);
      setHighlightKural(kuralNumber ?? null);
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
    setActiveTerms([]);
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
        concordanceArcs={concordanceArcs}
        concordanceHighlightIds={concordanceHighlightIds}
        concordanceIntersectionIds={concordanceIntersectionIds}
        concordanceSecondaryIds={concordanceSecondaryIds}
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
        concordanceSummary={concordanceSummary}
        onJumpConcordanceMatch={handleJumpConcordanceMatch}
        onClearConcordance={() => setActiveTerms([])}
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
        resolveTermKey={resolveTermKey}
        getTermMeta={getTermMeta}
        activeTerms={activeTerms}
        concordanceSummary={concordanceSummary}
        concordanceSharedKurals={concordanceSharedKurals}
        onToggleTerm={handleToggleTerm}
        onClearTerms={() => setActiveTerms([])}
        onJumpConcordanceMatch={handleJumpConcordanceMatch}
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
