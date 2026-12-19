"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Fuse from "fuse.js";
import { Palette, RotateCcw, Search, X } from "lucide-react";
import type { AthikaramNode, SearchEntry, ThemeId } from "@/types/universe";
import { THEME_ORDER, THEMES } from "@/lib/themes";
import { dataUrl } from "@/lib/paths";

interface TopBarProps {
  nodes: AthikaramNode[];
  theme: ThemeId;
  onChangeTheme: (t: ThemeId) => void;
  onResetCamera: () => void;
  onSelectSearchResult: (chapterId: number, kuralNumber?: number) => void;
  onSearchHighlight: (ids: Set<number> | null) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

interface UnifiedHit {
  chapterId: number;
  kuralNumber?: number;
  titleTamil: string;
  titleEnglish: string;
  snippet: string;
  paalKey: "aram" | "porul" | "inbam";
}

export default function TopBar({
  nodes,
  theme,
  onChangeTheme,
  onResetCamera,
  onSelectSearchResult,
  onSearchHighlight,
  searchInputRef,
}: TopBarProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [corpus, setCorpus] = useState<SearchEntry[] | null>(null);
  const [loadingCorpus, setLoadingCorpus] = useState(false);
  const [corpusError, setCorpusError] = useState(false);
  const [activeResultIdx, setActiveResultIdx] = useState(-1);
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);

  const loadCorpus = async () => {
    if (corpus || loadingCorpus) return;
    setLoadingCorpus(true);
    setCorpusError(false);
    try {
      const res = await fetch(dataUrl("/data/search-corpus.json"));
      if (!res.ok) throw new Error("Failed");
      const json = (await res.json()) as SearchEntry[];
      setCorpus(json);
    } catch {
      setCorpusError(true);
    } finally {
      setLoadingCorpus(false);
    }
  };

  // Lazy-fetch full Kural+Urai search corpus during browser idle time
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(() => void loadCorpus(), { timeout: 2600 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => void loadCorpus(), 1800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close dropdowns on outside click or Escape key
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (themeMenuOpen) {
          setThemeMenuOpen(false);
          e.stopPropagation();
        } else if (isOpen) {
          setIsOpen(false);
          e.stopPropagation();
        }
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [themeMenuOpen, isOpen]);

  const nodeFuse = useMemo(
    () =>
      new Fuse(nodes, {
        keys: [
          { name: "tamil", weight: 2.2 },
          { name: "english", weight: 1.6 },
          { name: "iyal", weight: 0.9 },
          { name: "concepts", weight: 1.2 },
          { name: "id", weight: 0.8 },
        ],
        threshold: 0.34,
        ignoreLocation: true,
      }),
    [nodes]
  );

  const corpusFuse = useMemo(() => {
    if (!corpus) return null;
    return new Fuse(corpus, {
      keys: [
        { name: "l", weight: 2.0 },
        { name: "at", weight: 1.6 },
        { name: "en", weight: 1.4 },
        { name: "u", weight: 1.0 },
        { name: "k", weight: 0.9 },
      ],
      threshold: 0.34,
      ignoreLocation: true,
    });
  }, [corpus]);

  const results = useMemo<UnifiedHit[]>(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];

    // Direct numeric lookup (1-1330 kural or 1-133 athikaram)
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      const exactHits: UnifiedHit[] = [];
      if (num >= 1 && num <= 133) {
        const ch = nodes.find((n) => n.id === num);
        if (ch) {
          exactHits.push({
            chapterId: ch.id,
            titleTamil: ch.tamil,
            titleEnglish: ch.english,
            snippet: `Chapter #${ch.id} · Kurals ${ch.kuralStart}–${ch.kuralEnd}`,
            paalKey: ch.paalKey,
          });
        }
      }
      if (num >= 1 && num <= 1330) {
        const chId = Math.ceil(num / 10);
        const ch = nodes.find((n) => n.id === chId);
        if (ch) {
          exactHits.push({
            chapterId: ch.id,
            kuralNumber: num,
            titleTamil: `${ch.tamil} · #${num}`,
            titleEnglish: ch.english,
            snippet: `Open Kural #${num} directly`,
            paalKey: ch.paalKey,
          });
        }
      }
      return exactHits;
    }

    const out: UnifiedHit[] = [];
    const seen = new Set<string>();

    // Instant chapter-level hits first
    for (const r of nodeFuse.search(trimmed, { limit: 6 })) {
      const n = r.item;
      const key = `c-${n.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        chapterId: n.id,
        titleTamil: n.tamil,
        titleEnglish: n.english,
        snippet: `${n.paal} · ${n.iyal} (#${n.id})`,
        paalKey: n.paalKey,
      });
    }

    // Full Kural + English + Urai hits when corpus is loaded
    if (corpusFuse) {
      for (const r of corpusFuse.search(trimmed, { limit: 10 })) {
        const item = r.item;
        const key = `k-${item.k}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          chapterId: item.c,
          kuralNumber: item.k,
          titleTamil: item.at,
          titleEnglish: item.ae,
          snippet: `#${item.k}: ${item.l}`,
          paalKey: item.p,
        });
      }
    }

    return out.slice(0, 12);
  }, [query, nodes, nodeFuse, corpusFuse]);

  useEffect(() => {
    if (!query.trim()) {
      onSearchHighlight(null);
      return;
    }
    if (results.length > 0) {
      onSearchHighlight(new Set(results.map((r) => r.chapterId)));
    } else {
      onSearchHighlight(new Set());
    }
  }, [query, results, onSearchHighlight]);

  const activeTheme = THEMES[theme];
  const paalColor = (k: "aram" | "porul" | "inbam") => activeTheme.paal[k];

  const SUGGESTIONS = ["வான்சிறப்பு", "அன்பு", "love", "400"];

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-2 px-3 pt-safe sm:px-5 sm:pt-4">
      {/* Brand badge */}
      <div
        className={`glass-panel pointer-events-auto flex items-center gap-2.5 rounded-2xl px-3.5 py-2 transition-all ${
          mobileSearchExpanded ? "hidden sm:flex" : "flex"
        }`}
      >
        <img
          src={dataUrl("/logo.svg")}
          alt=""
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 rounded-full p-0.5"
          style={{ backgroundColor: activeTheme.isLight ? "#050711" : "transparent" }}
          aria-hidden="true"
        />
        <div className="leading-tight">
          <h1 className="font-tamil text-sm font-bold tracking-tight sm:text-base">
            திருக்குறள் பிரபஞ்சம்
          </h1>
          <p className="hidden text-[11px] opacity-70 sm:block">
            Thirukkural 3D Universe · 133 · 1,330
          </p>
        </div>
      </div>

      {/* Fuzzy Search */}
      <div
        ref={containerRef}
        className={`pointer-events-auto relative flex-1 sm:max-w-md ${
          mobileSearchExpanded ? "block" : "hidden sm:block"
        }`}
      >
        <div className="glass-panel flex h-11 items-center gap-2 rounded-2xl px-3.5">
          <Search className="h-4 w-4 shrink-0 opacity-65" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            role="combobox"
            aria-expanded={isOpen}
            aria-controls="kural-search-listbox"
            aria-activedescendant={
              isOpen && activeResultIdx >= 0 ? `search-opt-${activeResultIdx}` : undefined
            }
            onFocus={() => {
              setIsOpen(true);
              void loadCorpus();
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveResultIdx(-1);
              setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (!isOpen || results.length === 0) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveResultIdx((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveResultIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && activeResultIdx >= 0) {
                e.preventDefault();
                const hit = results[activeResultIdx];
                if (hit) {
                  onSelectSearchResult(hit.chapterId, hit.kuralNumber);
                  setIsOpen(false);
                  setMobileSearchExpanded(false);
                }
              }
            }}
            placeholder="Search Kurals, chapters, or meanings…"
            aria-label="Search Thirukkural Kurals, chapters, English translations, and Tamil commentaries"
            className="h-full w-full bg-transparent text-sm outline-none placeholder:opacity-60"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveResultIdx(-1);
                onSearchHighlight(null);
              }}
              aria-label="Clear search"
              className="focus-ring flex h-11 w-11 -mr-2 shrink-0 cursor-pointer items-center justify-center rounded-xl opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {mobileSearchExpanded && (
            <button
              type="button"
              onClick={() => {
                setMobileSearchExpanded(false);
                setIsOpen(false);
              }}
              className="focus-ring flex min-h-11 shrink-0 cursor-pointer items-center rounded-xl px-2.5 text-xs font-medium opacity-85 sm:hidden"
            >
              Done
            </button>
          )}
        </div>

        {/* Search Dropdown */}
        {isOpen && (
          <div
            id="kural-search-listbox"
            className="glass-panel-strong thin-scroll absolute inset-x-0 top-13 max-h-[58vh] overflow-y-auto rounded-2xl p-2"
            role="listbox"
            aria-label="Search results"
          >
            {loadingCorpus && !corpus && (
              <p className="px-3 py-1.5 text-[11px] opacity-70">
                Loading full 1,330 Kurals &amp; commentaries…
              </p>
            )}
            {corpusError && !corpus && (
              <div className="mb-1 flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-inner)] px-3 py-2 text-xs">
                <span>Full Kural search couldn&apos;t load. Chapter search still works.</span>
                <button
                  type="button"
                  onClick={() => void loadCorpus()}
                  className="focus-ring shrink-0 cursor-pointer rounded-lg px-2 py-1 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}
            {!query.trim() ? (
              <div className="p-2">
                <p className="mb-2 text-[11px] opacity-70">Try searching:</p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setQuery(s)}
                      className="focus-ring font-tamil min-h-9 cursor-pointer rounded-xl border border-[var(--glass-border)] px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : results.length === 0 ? (
              <div className="space-y-2 px-3 py-4 text-center">
                <p className="text-sm opacity-75">
                  No matches for &ldquo;{query}&rdquo;.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setQuery(s)}
                      className="focus-ring font-tamil min-h-9 cursor-pointer rounded-xl border border-[var(--glass-border)] px-3 py-1 text-xs hover:bg-[var(--surface-hover)]"
                    >
                      Try {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {results.map((hit, idx) => (
                  <li key={`${hit.chapterId}-${hit.kuralNumber ?? "ch"}-${idx}`} role="presentation">
                    <button
                      id={`search-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={activeResultIdx === idx}
                      onClick={() => {
                        onSelectSearchResult(hit.chapterId, hit.kuralNumber);
                        setIsOpen(false);
                        setMobileSearchExpanded(false);
                      }}
                      className={`focus-ring flex min-h-11 w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-hover)] ${
                        activeResultIdx === idx ? "bg-[var(--surface-hover)] ring-1 ring-[var(--ring)]" : ""
                      }`}
                    >
                      <span
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: paalColor(hit.paalKey) }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-tamil truncate text-sm font-semibold">
                            {hit.titleTamil}
                          </span>
                          <span className="shrink-0 text-[11px] opacity-65">
                            {hit.kuralNumber ? `குறள் #${hit.kuralNumber}` : `#${hit.chapterId}`}
                          </span>
                        </div>
                        <p className="font-tamil truncate text-xs opacity-75">
                          {hit.snippet}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Right utility actions */}
      <div
        className={`pointer-events-auto flex items-center gap-2 ${
          mobileSearchExpanded ? "hidden sm:flex" : "flex"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setMobileSearchExpanded(true);
            void loadCorpus();
            window.setTimeout(() => searchInputRef?.current?.focus(), 60);
          }}
          aria-label="Open search"
          className="glass-panel focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl transition-colors hover:bg-[var(--surface-hover)] sm:hidden"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* 4-Theme Switcher */}
        <div ref={themeRef} className="relative">
          <button
            type="button"
            onClick={() => setThemeMenuOpen((v) => !v)}
            aria-label="Switch theme"
            aria-expanded={themeMenuOpen}
            className="glass-panel focus-ring flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 transition-colors hover:bg-[var(--surface-hover)]"
          >
            <Palette className="h-4 w-4" aria-hidden="true" />
            <span className="hidden text-xs font-medium lg:inline">
              {activeTheme.labelEnglish}
            </span>
          </button>

          {themeMenuOpen && (
            <div
              className="glass-panel-strong absolute right-0 top-13 w-48 rounded-2xl p-1.5"
              role="menu"
              aria-label="Theme modes"
            >
              {THEME_ORDER.map((tid) => {
                const t = THEMES[tid];
                const selected = tid === theme;
                return (
                  <button
                    key={tid}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => {
                      onChangeTheme(tid);
                      setThemeMenuOpen(false);
                    }}
                    className={`focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-[var(--surface-hover)] ${
                      selected ? "font-semibold ring-1 ring-[var(--accent)]" : ""
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full"
                      style={{
                        backgroundColor: t.swatch,
                        border: "1px solid var(--swatch-border)",
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-tamil text-xs leading-tight">{t.labelTamil}</div>
                      <div className="text-[11px] opacity-65">{t.labelEnglish}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Camera Reset */}
        <button
          type="button"
          onClick={onResetCamera}
          aria-label="Reset camera view"
          title="Reset camera"
          className="glass-panel focus-ring flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl transition-colors hover:bg-[var(--surface-hover)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
