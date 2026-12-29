"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import rawIndex from "@/data/universe-index.json";
import type {
  AtlasTab,
  ConcordanceArc,
  ConcordanceIndex,
  ConcordanceTermMeta,
  EthicsFilter,
  JourneyStop,
  KuralDetail,
  LensMode,
  LifeStageId,
  MotifId,
  PaalKey,
  ProsodyFilter,
  ProsodyIndex,
  RibbonLayer,
  ScholarStyleFilter,
  ThemeId,
  UniverseIndex,
  ViewMode,
  VirtueId,
} from "@/types/universe";
import {
  DEFAULT_VIRTUE_WEIGHTS,
  computeGravityMetrics,
  computeStabilityCurve,
} from "@/lib/gravity";
import {
  buildShareUrl,
  decodeJourney,
  downloadTextFile,
  encodeJourney,
  exportSvgAsPng,
  renderJourneySvg,
} from "@/lib/journey";
import { speakTamil, startSeerBeatClock, stopTamilSpeech, type SeerBeat } from "@/lib/speech";
import UniverseCanvas from "@/components/scene/UniverseCanvas";
import {
  buildIyalSegments,
  computeOrphanInfo,
} from "@/lib/canonical-ribbon";
import { matchingChaptersForProsody } from "@/lib/prosody";
import { filterScholarNodes } from "@/lib/scholar-simplex";
import { filterEthicsNodes } from "@/lib/polarity";
import TopBar from "@/components/hud/TopBar";
import MoodBar from "@/components/hud/MoodBar";
import ModeDock from "@/components/hud/ModeDock";
import AtlasPanel from "@/components/hud/AtlasPanel";
import NodeTooltip from "@/components/hud/NodeTooltip";
import JourneyOverlay from "@/components/hud/JourneyOverlay";
import KuralDrawer, { type ConnectedChapter } from "@/components/hud/KuralDrawer";
import type { MoodId, MoodPreset } from "@/lib/moods";
import { dataUrl } from "@/lib/paths";

const UNIVERSE_DATA = rawIndex as unknown as UniverseIndex;
const TOKEN_PUNCT_RE = /[.,;?!:"'()\[\]{}\u200B-\u200D\uFEFF]/g;
const MAX_CONCORDANCE_ARCS = 36;
let concordanceCache: ConcordanceIndex | null = null;
let concordancePromise: Promise<ConcordanceIndex> | null = null;
let prosodyCache: ProsodyIndex | null = null;
let prosodyPromise: Promise<ProsodyIndex> | null = null;

function fetchProsody(): Promise<ProsodyIndex> {
  if (prosodyCache) return Promise.resolve(prosodyCache);
  if (prosodyPromise) return prosodyPromise;
  prosodyPromise = fetch(dataUrl("/data/prosody-index.json"))
    .then((res) => {
      if (!res.ok) throw new Error("Failed to load prosody index");
      return res.json() as Promise<ProsodyIndex>;
    })
    .then((json) => {
      prosodyCache = json;
      return json;
    })
    .catch((err) => {
      prosodyPromise = null;
      throw err;
    });
  return prosodyPromise;
}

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
  const [lens, setLens] = useState<LensMode>("paal");
  const [theme, setTheme] = useState<ThemeId>("cosmic-dark");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [highlightKural, setHighlightKural] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [previewNodeId, setPreviewNodeId] = useState<number | null>(null);
  const [activeLifeStage, setActiveLifeStage] = useState<LifeStageId | null>(null);
  const [virtueWeights, setVirtueWeights] = useState<Record<VirtueId, number>>(() => ({
    ...DEFAULT_VIRTUE_WEIGHTS,
  }));
  const [focusedVirtue, setFocusedVirtue] = useState<VirtueId>("vaimai");
  const [activeMotif, setActiveMotif] = useState<MotifId | null>(null);
  const [activeMood, setActiveMood] = useState<MoodId | null>(null);
  const [moodHighlightIds, setMoodHighlightIds] = useState<Set<number> | null>(null);
  const [trailIds, setTrailIds] = useState<number[]>([]);
  const [lanternMode, setLanternMode] = useState(false);
  const [reciting, setReciting] = useState(false);
  const [activeSeer, setActiveSeer] = useState<SeerBeat | null>(null);
  const [chapterMeta, setChapterMeta] = useState<{
    chapterId: number;
    intraLinks: Array<[number, number, number]>;
    kuralWeights: number[];
    seerByKural: Record<number, [number, number]>;
    kurals: KuralDetail[];
  } | null>(null);
  const [playingJourney, setPlayingJourney] = useState(false);
  const [journeyStops, setJourneyStops] = useState<JourneyStop[]>([]);
  const [journeyStepIdx, setJourneyStepIdx] = useState(0);
  const [journeyPaused, setJourneyPaused] = useState(false);
  const [journeyNotice, setJourneyNotice] = useState<string | null>(null);
  const [searchHighlightIds, setSearchHighlightIds] = useState<Set<number> | null>(null);
  const [ribbonOpen, setRibbonOpen] = useState(false);
  const [atlasTab, setAtlasTab] = useState<AtlasTab>("spine");
  const [ribbonLayer, setRibbonLayer] = useState<RibbonLayer>("cross");
  const [activeIyalKey, setActiveIyalKey] = useState<string | null>(null);
  const [ribbonHoveredId, setRibbonHoveredId] = useState<number | null>(null);
  const [prosodyFilter, setProsodyFilter] = useState<ProsodyFilter>("all");
  const [scholarFilter, setScholarFilter] = useState<ScholarStyleFilter>("all");
  const [ethicsFilter, setEthicsFilter] = useState<EthicsFilter>("all");
  const [atlasPaalFilter, setAtlasPaalFilter] = useState<PaalKey | "all">("all");
  const [prosody, setProsody] = useState<ProsodyIndex | null>(prosodyCache);
  const [prosodyLoading, setProsodyLoading] = useState(false);
  const [prosodyError, setProsodyError] = useState<string | null>(null);
  const [compareSignal, setCompareSignal] = useState(0);
  const [concordance, setConcordance] = useState<ConcordanceIndex | null>(concordanceCache);
  const [activeTerms, setActiveTerms] = useState<string[]>([]);
  const [resetSignal, setResetSignal] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const hoverCardRef = useRef<HTMLDivElement | null>(null);
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const pointerInCardRef = useRef(false);
  const urlReadyRef = useRef(false);
  const exportProjectionRef = useRef<(() => Array<{ id: number; x: number; y: number }>) | null>(null);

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

  // Honor ?j=... journey state OR legacy ?chapter=<1..133> deep link from SSG pages
  useEffect(() => {
    const search = window.location.search;
    const decoded = decodeJourney(search);
    if (decoded) {
      if (decoded.mode) setMode(decoded.mode);
      if (decoded.theme) setTheme(decoded.theme);
      if (decoded.lens) setLens(decoded.lens);
      if (decoded.virtueWeights) setVirtueWeights(decoded.virtueWeights);
      if (decoded.terms) setActiveTerms(decoded.terms);
      if (decoded.atlasOpen || decoded.ribbonOpen) setRibbonOpen(true);
      if (decoded.atlasTab) setAtlasTab(decoded.atlasTab);
      if (decoded.ribbonLayer) setRibbonLayer(decoded.ribbonLayer);
      if (decoded.prosodyFilter) setProsodyFilter(decoded.prosodyFilter);
      if (decoded.scholarFilter) setScholarFilter(decoded.scholarFilter);
      if (decoded.ethicsFilter) setEthicsFilter(decoded.ethicsFilter);
      if (decoded.stops && decoded.stops.length > 0) {
        setTrailIds(decoded.stops.map((s) => s.c).slice(-8));
        setSelectedId(decoded.stops[0].c);
        setHighlightKural(decoded.stops[0].k ?? null);
        if (decoded.stops.length >= 2) {
          setJourneyStops(decoded.stops);
          setJourneyStepIdx(0);
          setJourneyPaused(false);
          setPlayingJourney(true);
        }
      }
      urlReadyRef.current = true;
      return;
    }

    const params = new URLSearchParams(search);
    const chParam = Number(params.get("chapter"));
    if (Number.isInteger(chParam) && chParam >= 1 && chParam <= 133) {
      setSelectedId(chParam);
      setTrailIds([chParam]);
    }
    urlReadyRef.current = true;
  }, []);

  // Sync shareable journey URL smoothly without Next.js static-export navigation
  useEffect(() => {
    if (!urlReadyRef.current) return;
    const timer = window.setTimeout(() => {
      const stops: JourneyStop[] = trailIds.map((c) =>
        c === selectedId && highlightKural ? { c, k: highlightKural } : { c }
      );
      const q = encodeJourney({
        stops,
        mode,
        theme,
        lens,
        terms: activeTerms,
        virtueWeights,
        atlasOpen: ribbonOpen,
        atlasTab,
        ribbonLayer,
        prosodyFilter,
        scholarFilter,
        ethicsFilter,
      });
      const nextUrl = q ? `${window.location.pathname}?${q}` : window.location.pathname;
      window.history.replaceState(null, "", nextUrl);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [trailIds, selectedId, highlightKural, mode, theme, lens, activeTerms, virtueWeights, ribbonOpen, atlasTab, ribbonLayer, prosodyFilter, scholarFilter, ethicsFilter]);

  const loadProsody = useCallback(() => {
    if (prosody || prosodyLoading) return;
    setProsodyLoading(true);
    setProsodyError(null);
    fetchProsody()
      .then((json) => {
        setProsody(json);
        setProsodyLoading(false);
      })
      .catch(() => {
        setProsodyError("Could not load prosody index.");
        setProsodyLoading(false);
      });
  }, [prosody, prosodyLoading]);

  useEffect(() => {
    if (ribbonOpen && atlasTab === "prosody" && !prosody) {
      loadProsody();
    }
  }, [ribbonOpen, atlasTab, prosody, loadProsody]);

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
    if (selectedId != null || (ribbonOpen && ribbonLayer === "concordance")) {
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
  }, [concordance, selectedId, ribbonOpen, ribbonLayer]);

  // Keyboard shortcuts: 1-4 switch modes, Escape closes layers in priority order, / focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";

      if (e.key === "Escape") {
        if (previewNodeId != null) {
          handleDismissPreview();
        } else if (playingJourney) {
          setPlayingJourney(false);
          setJourneyPaused(false);
        } else if (reciting) {
          stopTamilSpeech();
          setReciting(false);
          setActiveSeer(null);
        } else if (activeTerms.length > 0) {
          setActiveTerms([]);
        } else if (activeIyalKey != null) {
          setActiveIyalKey(null);
        } else if (atlasTab === "prosody" && prosodyFilter !== "all") {
          setProsodyFilter("all");
        } else if (atlasTab === "scholars" && (scholarFilter !== "all" || atlasPaalFilter !== "all")) {
          setScholarFilter("all");
          setAtlasPaalFilter("all");
        } else if (atlasTab === "ethics" && (ethicsFilter !== "all" || atlasPaalFilter !== "all")) {
          setEthicsFilter("all");
          setAtlasPaalFilter("all");
        } else if (ribbonOpen) {
          setRibbonOpen(false);
          setRibbonHoveredId(null);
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
  }, [previewNodeId, handleDismissPreview, playingJourney, reciting, activeTerms.length, activeIyalKey, atlasTab, prosodyFilter, scholarFilter, ethicsFilter, atlasPaalFilter, ribbonOpen, lanternMode, selectedId, activeMotif, activeLifeStage]);

  const nodeById = useMemo(
    () => new Map(UNIVERSE_DATA.nodes.map((n) => [n.id, n])),
    []
  );

  const { orphanIds: ribbonOrphanIds } = useMemo(
    () => computeOrphanInfo(UNIVERSE_DATA.nodes, UNIVERSE_DATA.conceptLinks),
    []
  );

  const ribbonIyalSegments = useMemo(
    () => buildIyalSegments(UNIVERSE_DATA.nodes, ribbonOrphanIds),
    [ribbonOrphanIds]
  );

  const ribbonHighlightIds = useMemo<Set<number> | null>(() => {
    if (!ribbonOpen) return null;
    if (atlasTab === "spine") {
      if (activeIyalKey != null) {
        const seg = ribbonIyalSegments.find((s) => s.key === activeIyalKey);
        return seg ? new Set(seg.chapterIds) : null;
      }
      if (ribbonLayer === "orphans") return ribbonOrphanIds;
      return null;
    }
    if (atlasTab === "prosody") {
      return prosody ? matchingChaptersForProsody(prosody, prosodyFilter) : null;
    }
    if (atlasTab === "scholars") {
      return filterScholarNodes(UNIVERSE_DATA.nodes, scholarFilter, atlasPaalFilter);
    }
    if (atlasTab === "ethics") {
      return filterEthicsNodes(UNIVERSE_DATA.nodes, ethicsFilter, atlasPaalFilter);
    }
    return null;
  }, [ribbonOpen, atlasTab, activeIyalKey, ribbonIyalSegments, ribbonLayer, ribbonOrphanIds, prosody, prosodyFilter, scholarFilter, ethicsFilter, atlasPaalFilter]);

  const combinedHighlightIds = useMemo<Set<number> | null>(() => {
    if (searchHighlightIds && ribbonHighlightIds) {
      const inter = new Set<number>();
      for (const id of searchHighlightIds) {
        if (ribbonHighlightIds.has(id)) inter.add(id);
      }
      return inter;
    }
    return searchHighlightIds ?? ribbonHighlightIds;
  }, [searchHighlightIds, ribbonHighlightIds]);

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

  // Live destabilization, re-parenting, and tipping-point curve for Gravity Wells mode
  const virtueChapterSet = useMemo(
    () => new Set(UNIVERSE_DATA.gravityWells.map((w) => w.chapterId)),
    []
  );

  const { detachedCount, reparentedCount, stabilityPct } = useMemo(() => {
    const m = computeGravityMetrics(UNIVERSE_DATA.nodes, virtueChapterSet, virtueWeights);
    return {
      detachedCount: m.detached,
      reparentedCount: m.reparented,
      stabilityPct: m.stabilityPct,
    };
  }, [virtueChapterSet, virtueWeights]);

  const stabilityCurve = useMemo(
    () => computeStabilityCurve(UNIVERSE_DATA.nodes, virtueChapterSet, virtueWeights, focusedVirtue),
    [virtueChapterSet, virtueWeights, focusedVirtue]
  );

  // Auto-step Recite Chapter around 10-Lantern ring with deterministic 4+3 / 5+3 Seer beat clock
  useEffect(() => {
    if (!reciting || !selectedNode || !chapterMeta || chapterMeta.chapterId !== selectedNode.id) {
      setActiveSeer(null);
      return;
    }
    const targetK =
      highlightKural != null &&
      highlightKural >= selectedNode.kuralStart &&
      highlightKural <= selectedNode.kuralEnd
        ? highlightKural
        : selectedNode.kuralStart;
    const kObj = chapterMeta.kurals.find((k) => k.n === targetK) ?? chapterMeta.kurals[0];
    if (!kObj) {
      setReciting(false);
      return;
    }
    if (highlightKural !== kObj.n) {
      setHighlightKural(kObj.n);
    }

    let advanced = false;
    let nextTimer: number | null = null;
    const advance = () => {
      if (advanced) return;
      advanced = true;
      nextTimer = window.setTimeout(() => {
        if (kObj.n < selectedNode.kuralEnd) {
          setHighlightKural(kObj.n + 1);
        } else {
          setReciting(false);
          setActiveSeer(null);
        }
      }, 320);
    };

    const stopClock = startSeerBeatClock(kObj.l1, kObj.l2, 0.88, setActiveSeer, advance);
    const speechRes = speakTamil(`${kObj.l1} ${kObj.l2}`, {
      onEnd: advance,
      onError: () => {
        // Keep silent meter-only clock driving the visual cadence cleanly
      },
    });
    if (!speechRes.ok) {
      // Pure visual meter-only cadence
    }

    return () => {
      stopClock();
      stopTamilSpeech();
      if (nextTimer != null) window.clearTimeout(nextTimer);
    };
  }, [reciting, selectedNode, chapterMeta, highlightKural]);

  // Auto-advance cinematic Constellation Journey reel
  useEffect(() => {
    if (!playingJourney || journeyPaused || journeyStops.length === 0) return;
    const stop = journeyStops[journeyStepIdx];
    if (stop) {
      setSelectedId(stop.c);
      setHighlightKural(stop.k ?? null);
    }
    if (journeyStops.length < 2) return;
    const timer = window.setTimeout(() => {
      setJourneyStepIdx((i) => (i + 1) % journeyStops.length);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [playingJourney, journeyPaused, journeyStepIdx, journeyStops]);

  const handleSelectNode = useCallback(
    (id: number, kuralNumber?: number) => {
      handleDismissPreview();
      setPlayingJourney(false);
      setReciting(false);
      setActiveSeer(null);
      setSelectedId(id);
      setHighlightKural(kuralNumber ?? null);
      pushTrail(id);
    },
    [handleDismissPreview, pushTrail]
  );

  const handleSelectSearchResult = useCallback(
    (chapterId: number, kuralNumber?: number) => {
      setPlayingJourney(false);
      setReciting(false);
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
      setPlayingJourney(false);
      setActiveMood(mood.id);
      setMoodHighlightIds(new Set(mood.chapterIds));
      setSelectedId(mood.bestChapterId);
      setHighlightKural(mood.bestKural);
      pushTrail(mood.bestChapterId);
    },
    [pushTrail]
  );

  const handleChangeVirtueWeight = useCallback((id: VirtueId, weight: number) => {
    setFocusedVirtue(id);
    setVirtueWeights((prev) => ({ ...prev, [id]: Math.max(0, Math.min(1, weight)) }));
  }, []);

  const handleToggleVirtue = useCallback((id: VirtueId) => {
    setFocusedVirtue(id);
    setVirtueWeights((prev) => ({ ...prev, [id]: prev[id] > 0.05 ? 0 : 1 }));
  }, []);

  const handlePlayJourney = useCallback(() => {
    if (trailIds.length < 2) return;
    setReciting(false);
    setLanternMode(false);
    setJourneyStops(trailIds.map((c) => (c === selectedId && highlightKural ? { c, k: highlightKural } : { c })));
    setJourneyStepIdx(0);
    setJourneyPaused(false);
    setPlayingJourney(true);
  }, [trailIds, selectedId, highlightKural]);

  const showJourneyNotice = useCallback((msg: string) => {
    setJourneyNotice(msg);
    window.setTimeout(() => setJourneyNotice(null), 2600);
  }, []);

  const handleCopyJourneyLink = useCallback(() => {
    const stops: JourneyStop[] = trailIds.map((c) =>
      c === selectedId && highlightKural ? { c, k: highlightKural } : { c }
    );
    const url = buildShareUrl({
      stops,
      mode,
      theme,
      lens,
      terms: activeTerms,
      virtueWeights,
      atlasOpen: ribbonOpen,
      atlasTab,
      ribbonLayer,
      prosodyFilter,
      scholarFilter,
      ethicsFilter,
    });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => showJourneyNotice("Link copied"))
        .catch(() => showJourneyNotice("Copy blocked"));
    } else {
      showJourneyNotice("Clipboard unavailable");
    }
  }, [trailIds, selectedId, highlightKural, mode, theme, lens, activeTerms, virtueWeights, ribbonOpen, atlasTab, ribbonLayer, prosodyFilter, scholarFilter, ethicsFilter, showJourneyNotice]);

  const handleExportPostcard = useCallback(
    (format: "svg" | "png") => {
      const projected = exportProjectionRef.current?.() ?? [];
      if (projected.length === 0) {
        showJourneyNotice("Wait for scene");
        return;
      }
      const svg = renderJourneySvg({
        theme,
        mode,
        nodes: UNIVERSE_DATA.nodes,
        projectedCoords: projected,
        trailIds,
        activeTerms,
      });
      if (format === "svg") {
        downloadTextFile(svg, "image/svg+xml;charset=utf-8", "thirukkural-journey.svg");
        showJourneyNotice("SVG saved");
      } else {
        void exportSvgAsPng(svg, 1200, 630, "thirukkural-journey.png").then((ok) =>
          showJourneyNotice(ok ? "PNG saved" : "Saved SVG fallback")
        );
      }
    },
    [theme, mode, trailIds, activeTerms, showJourneyNotice]
  );

  const handleChangeMode = useCallback((m: ViewMode) => {
    setMode(m);
    handleDismissPreview();
  }, [handleDismissPreview]);

  const handleResetCamera = useCallback(() => {
    handleDismissPreview();
    stopTamilSpeech();
    setReciting(false);
    setActiveSeer(null);
    setPlayingJourney(false);
    setLanternMode(false);
    setActiveTerms([]);
    setSelectedId(null);
    setHighlightKural(null);
    setTrailIds([]);
    setActiveMood(null);
    setMoodHighlightIds(null);
    setActiveIyalKey(null);
    setRibbonHoveredId(null);
    setProsodyFilter("all");
    setScholarFilter("all");
    setEthicsFilter("all");
    setAtlasPaalFilter("all");
    setVirtueWeights({ ...DEFAULT_VIRTUE_WEIGHTS });
    setResetSignal((s) => s + 1);
  }, [handleDismissPreview]);

  const activeSeerCounts: [number, number] | null =
    selectedNode && chapterMeta && chapterMeta.chapterId === selectedNode.id && highlightKural != null
      ? chapterMeta.seerByKural[highlightKural] ?? [4, 3]
      : null;

  return (
    <main className="relative h-dvh w-screen overflow-hidden">
      {/* Persistent WebGL Canvas — NEVER unmounts across mode switches */}
      <UniverseCanvas
        data={UNIVERSE_DATA}
        mode={mode}
        lens={lens}
        theme={theme}
        selectedId={selectedId}
        hoveredId={ribbonHoveredId ?? hoveredId}
        previewNodeId={previewNodeId}
        connectedChapters={connectedChapters}
        hoverCardRef={hoverCardRef}
        activeLifeStage={activeLifeStage}
        virtueWeights={virtueWeights}
        activeMotif={activeMotif}
        searchHighlightIds={combinedHighlightIds}
        moodHighlightIds={moodHighlightIds}
        concordanceArcs={concordanceArcs}
        concordanceHighlightIds={concordanceHighlightIds}
        concordanceIntersectionIds={concordanceIntersectionIds}
        concordanceSecondaryIds={concordanceSecondaryIds}
        trailIds={trailIds}
        lanternMode={lanternMode}
        selectedKural={highlightKural}
        intraLinks={chapterMeta?.chapterId === selectedId ? chapterMeta.intraLinks : undefined}
        kuralWeights={chapterMeta?.chapterId === selectedId ? chapterMeta.kuralWeights : undefined}
        activeSeer={activeSeer}
        activeSeerCounts={activeSeerCounts}
        reciting={reciting}
        playingJourney={playingJourney}
        exportProjectionRef={exportProjectionRef}
        onUserOrbitStart={() => {
          if (playingJourney) setJourneyPaused(true);
        }}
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

      {!playingJourney && (
        <div className={selectedId != null ? "hidden md:block" : "block"}>
          <MoodBar
            activeMood={activeMood}
            onSelectMood={handleSelectMood}
          />
        </div>
      )}

      {!playingJourney && (
        <ModeDock
          mode={mode}
          onChangeMode={handleChangeMode}
          lens={lens}
          onChangeLens={setLens}
          lifeStages={UNIVERSE_DATA.lifeStages}
          activeLifeStage={activeLifeStage}
          onSelectLifeStage={setActiveLifeStage}
          gravityWells={UNIVERSE_DATA.gravityWells}
          virtueWeights={virtueWeights}
          focusedVirtue={focusedVirtue}
          onChangeVirtueWeight={handleChangeVirtueWeight}
          onToggleVirtue={handleToggleVirtue}
          detachedCount={detachedCount}
          reparentedCount={reparentedCount}
          stabilityPct={stabilityPct}
          stabilityCurve={stabilityCurve}
          ulluraiMotifs={UNIVERSE_DATA.ulluraiMotifs}
          activeMotif={activeMotif}
          drawerOpen={selectedId != null}
          concordanceSummary={concordanceSummary}
          onJumpConcordanceMatch={handleJumpConcordanceMatch}
          onClearConcordance={() => setActiveTerms([])}
          ribbonOpen={ribbonOpen}
          onToggleRibbon={() => {
            setRibbonOpen((prev) => {
              if (prev) setRibbonHoveredId(null);
              return !prev;
            });
          }}
          ribbonSlot={
            ribbonOpen && !lanternMode ? (
              <AtlasPanel
                activeTab={atlasTab}
                onChangeTab={(nextTab) => {
                  setAtlasTab(nextTab);
                  setRibbonHoveredId(null);
                }}
                nodes={UNIVERSE_DATA.nodes}
                conceptLinks={UNIVERSE_DATA.conceptLinks}
                lifeStages={UNIVERSE_DATA.lifeStages}
                concordanceArcs={concordanceArcs}
                activeTerms={activeTerms}
                selectedId={selectedId}
                hoveredId={ribbonHoveredId ?? hoveredId}
                ribbonLayer={ribbonLayer}
                activeIyalKey={activeIyalKey}
                prosody={prosody}
                prosodyLoading={prosodyLoading}
                prosodyError={prosodyError}
                onRetryProsody={loadProsody}
                prosodyFilter={prosodyFilter}
                scholarFilter={scholarFilter}
                ethicsFilter={ethicsFilter}
                paalFilter={atlasPaalFilter}
                theme={theme}
                reducedMotion={reducedMotion}
                onChangeRibbonLayer={setRibbonLayer}
                onToggleIyal={setActiveIyalKey}
                onChangeProsodyFilter={setProsodyFilter}
                onChangeScholarFilter={setScholarFilter}
                onChangeEthicsFilter={setEthicsFilter}
                onChangePaalFilter={setAtlasPaalFilter}
                onSelectNode={handleSelectNode}
                onSelectScholarNode={(id) => {
                  setCompareSignal((n) => n + 1);
                  handleSelectNode(id);
                }}
                onHoverNode={setRibbonHoveredId}
                onQuickTerm={(term) => {
                  if (!concordance) {
                    void fetchConcordance()
                      .then((data) => {
                        setConcordance(data);
                        setActiveTerms([term]);
                      })
                      .catch(() => {});
                  } else {
                    setActiveTerms([term]);
                  }
                }}
                onClose={() => {
                  setRibbonOpen(false);
                  setRibbonHoveredId(null);
                }}
              />
            ) : null
          }
          onSelectMotif={setActiveMotif}
          onOpenFirstMotifChapter={handleSelectNode}
        />
      )}

      {playingJourney && (
        <JourneyOverlay
          stops={journeyStops}
          stepIndex={journeyStepIdx}
          paused={journeyPaused}
          nodes={UNIVERSE_DATA.nodes}
          theme={theme}
          onPrev={() => setJourneyStepIdx((i) => (i - 1 + journeyStops.length) % journeyStops.length)}
          onNext={() => setJourneyStepIdx((i) => (i + 1) % journeyStops.length)}
          onTogglePause={() => setJourneyPaused((p) => !p)}
          onOpenChapter={(cid, kn) => {
            setPlayingJourney(false);
            handleSelectNode(cid, kn);
          }}
          onExit={() => {
            setPlayingJourney(false);
            setJourneyPaused(false);
          }}
        />
      )}

      <NodeTooltip
        ref={hoverCardRef}
        node={lanternMode || playingJourney ? null : previewNode}
        theme={theme}
        onOpenChapter={handleSelectNode}
        onDismiss={handleDismissPreview}
        onPointerEnter={handleCardPointerEnter}
        onPointerLeave={handleCardPointerLeave}
      />

      {!playingJourney && (
        <KuralDrawer
          node={selectedNode}
          highlightKural={highlightKural}
          connectedChapters={connectedChapters}
          trailCount={trailIds.length}
          lanternMode={lanternMode}
          reciting={reciting}
          activeSeer={activeSeer}
          onToggleLanternMode={() => {
            setLanternMode((prev) => {
              const next = !prev;
              if (next && selectedNode && highlightKural == null) {
                setHighlightKural(selectedNode.kuralStart);
              }
              if (!next) {
                stopTamilSpeech();
                setReciting(false);
                setActiveSeer(null);
              }
              return next;
            });
          }}
          onToggleReciteChapter={() => {
            setReciting((prev) => {
              const next = !prev;
              if (next && selectedNode) {
                setLanternMode(true);
                if (
                  highlightKural == null ||
                  highlightKural < selectedNode.kuralStart ||
                  highlightKural > selectedNode.kuralEnd
                ) {
                  setHighlightKural(selectedNode.kuralStart);
                }
              } else {
                stopTamilSpeech();
                setActiveSeer(null);
              }
              return next;
            });
          }}
          onChapterMetaLoaded={setChapterMeta}
          onPlayJourney={handlePlayJourney}
          onCopyJourneyLink={handleCopyJourneyLink}
          onExportPostcard={handleExportPostcard}
          journeyNotice={journeyNotice}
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
          initialCompareSignal={compareSignal}
          onClose={() => {
            stopTamilSpeech();
            setReciting(false);
            setActiveSeer(null);
            setLanternMode(false);
            setSelectedId(null);
            setHighlightKural(null);
          }}
          onNavigateChapter={handleSelectNode}
        />
      )}
    </main>
  );
}
