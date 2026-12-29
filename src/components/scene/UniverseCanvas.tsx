"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type {
  ConcordanceArc,
  LensMode,
  LifeStageId,
  MotifId,
  ThemeId,
  UniverseIndex,
  ViewMode,
  VirtueId,
} from "@/types/universe";
import type { SeerBeat } from "@/lib/speech";
import { THEMES } from "@/lib/themes";
import type { ConnectedChapter } from "@/components/hud/KuralDrawer";
import NodesAndLinks from "./NodesAndLinks";
import UniverseBackdrop from "./UniverseBackdrop";
import GravityGrid from "./GravityGrid";
import UlluraiMirror from "./UlluraiMirror";
import LanternOrbit from "./LanternOrbit";

interface UniverseCanvasProps {
  data: UniverseIndex;
  mode: ViewMode;
  lens: LensMode;
  theme: ThemeId;
  selectedId: number | null;
  hoveredId: number | null;
  previewNodeId: number | null;
  connectedChapters: ConnectedChapter[];
  hoverCardRef: React.RefObject<HTMLDivElement | null>;
  activeLifeStage: LifeStageId | null;
  virtueWeights: Record<VirtueId, number>;
  activeMotif: MotifId | null;
  searchHighlightIds: Set<number> | null;
  moodHighlightIds: Set<number> | null;
  concordanceArcs: ConcordanceArc[];
  concordanceHighlightIds: Set<number> | null;
  concordanceIntersectionIds: Set<number> | null;
  concordanceSecondaryIds: Set<number> | null;
  trailIds: number[];
  lanternMode: boolean;
  selectedKural: number | null;
  intraLinks?: Array<[number, number, number]>;
  kuralWeights?: number[];
  activeSeer?: SeerBeat | null;
  activeSeerCounts?: [number, number] | null;
  reciting?: boolean;
  playingJourney?: boolean;
  exportProjectionRef?: React.MutableRefObject<(() => Array<{ id: number; x: number; y: number }>) | null>;
  onUserOrbitStart?: () => void;
  resetSignal: number;
  reducedMotion: boolean;
  onSelectNode: (id: number) => void;
  onSelectKural: (kuralNumber: number) => void;
  onHoverNode: (id: number | null) => void;
  onSelectMotif: (id: MotifId | null) => void;
}

const MODE_CAMERAS: Record<ViewMode, { pos: [number, number, number]; target: [number, number, number] }> = {
  universe: { pos: [-1, 15, 58], target: [-1, 2, 0] },
  helix: { pos: [0, 1.5, 49], target: [0, 0.5, 0] },
  gravity: { pos: [0, 27, 38], target: [0, -2.5, 0] },
  ullurai: { pos: [0, 11.5, 38], target: [0, 0.5, 0] },
};

function CameraRig({
  data,
  mode,
  selectedId,
  previewNodeId,
  connectedChapters,
  lanternMode,
  playingJourney,
  activeLifeStage,
  activeMotif,
  resetSignal,
  reducedMotion,
  livePositionsRef,
  focusPinRef,
  hoverCardRef,
  neighborPinRefs,
  exportProjectionRef,
  onUserOrbitStart,
}: {
  data: UniverseIndex;
  mode: ViewMode;
  selectedId: number | null;
  previewNodeId: number | null;
  connectedChapters: ConnectedChapter[];
  lanternMode: boolean;
  playingJourney?: boolean;
  activeLifeStage: LifeStageId | null;
  activeMotif: MotifId | null;
  resetSignal: number;
  reducedMotion: boolean;
  livePositionsRef: React.MutableRefObject<Float32Array>;
  focusPinRef: React.RefObject<HTMLButtonElement | null>;
  hoverCardRef: React.RefObject<HTMLDivElement | null>;
  neighborPinRefs: React.MutableRefObject<Array<HTMLButtonElement | null>>;
  exportProjectionRef?: React.MutableRefObject<(() => Array<{ id: number; x: number; y: number }>) | null>;
  onUserOrbitStart?: () => void;
}) {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const desiredPos = useRef(new THREE.Vector3(...MODE_CAMERAS.universe.pos));
  const desiredTarget = useRef(new THREE.Vector3(...MODE_CAMERAS.universe.target));
  const flightStartPos = useRef(new THREE.Vector3(...MODE_CAMERAS.universe.pos));
  const flightProgress = useRef(1);
  const arcHeight = useRef(0);
  const isAnimating = useRef(true);
  const userTookOver = useRef(false);
  const projVec = useRef(new THREE.Vector3());
  const liveNodeVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const upVec = useRef(new THREE.Vector3());
  const placedBoxes = useRef<Array<{ x: number; y: number }>>([]);

  const idToIndex = useMemo(() => {
    const m = new Map<number, number>();
    data.nodes.forEach((n, i) => m.set(n.id, i));
    return m;
  }, [data.nodes]);

  const computeFramedTarget = (nx: number, ny: number, nz: number, outTarget: THREE.Vector3, outPos: THREE.Vector3) => {
    const isMobile = size.width < 768;
    const dist = lanternMode
      ? isMobile ? 13.0 : 10.6
      : mode === "gravity" ? 15.5 : isMobile ? 19.0 : 14.5;
    const viewOffset = lanternMode
      ? new THREE.Vector3(0.4, isMobile ? 4.4 : 4.8, dist)
      : mode === "gravity"
        ? new THREE.Vector3(0, 8.2, 12.2)
        : new THREE.Vector3(2.4, 2.8, dist);

    // Build drawer-safe camera framing so the selected node NEVER hides behind the drawer
    const lookDir = viewOffset.clone().normalize().negate();
    rightVec.current.crossVectors(lookDir, THREE.Object3D.DEFAULT_UP).normalize();
    upVec.current.crossVectors(rightVec.current, lookDir).normalize();

    outTarget.set(nx, ny, nz);
    if (playingJourney) {
      // Full-viewport cinematic framing above bottom caption pill
      outTarget.addScaledVector(upVec.current, -1.35);
    } else if (isMobile) {
      // Shift look-at gently downward so node + floating pin sit squarely between TopBar and bottom sheet
      outTarget.addScaledVector(upVec.current, lanternMode ? -1.8 : -2.35);
    } else {
      // Shift look-at rightward so selected node rests centered in open left area beside 440px drawer
      outTarget.addScaledVector(rightVec.current, lanternMode ? 2.6 : 4.1);
    }
    outPos.copy(outTarget).add(viewOffset);
  };

  // Expose on-demand 2D projection snapshot for pure-SVG postcard export (zero per-frame overhead)
  useEffect(() => {
    if (!exportProjectionRef) return;
    exportProjectionRef.current = () => {
      const arr = livePositionsRef.current;
      const tmp = new THREE.Vector3();
      const out: Array<{ id: number; x: number; y: number }> = [];
      for (let i = 0; i < data.nodes.length; i++) {
        tmp.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]).project(camera);
        out.push({
          id: data.nodes[i].id,
          x: THREE.MathUtils.clamp(tmp.x * 0.5 + 0.5, 0.02, 0.98),
          y: THREE.MathUtils.clamp(-tmp.y * 0.5 + 0.5, 0.02, 0.98),
        });
      }
      return out;
    };
    return () => {
      exportProjectionRef.current = null;
    };
  }, [exportProjectionRef, data.nodes, camera, livePositionsRef]);

  // Mode change / explicit reset camera fly
  useEffect(() => {
    const preset = MODE_CAMERAS[mode];
    if (selectedId != null) return;
    desiredPos.current.set(...preset.pos);
    desiredTarget.current.set(...preset.target);
    flightStartPos.current.copy(camera.position);
    arcHeight.current = 0;
    flightProgress.current = 0;
    userTookOver.current = false;
    isAnimating.current = true;
  }, [mode, resetSignal, selectedId, camera]);

  // Fly to selected node's LIVE position (fixes drifting Gravity Wells bug!)
  useEffect(() => {
    if (selectedId == null) return;
    const idx = idToIndex.get(selectedId);
    if (idx == null) return;
    const posArr = livePositionsRef.current;
    const nx = posArr[idx * 3];
    const ny = posArr[idx * 3 + 1];
    const nz = posArr[idx * 3 + 2];

    computeFramedTarget(nx, ny, nz, desiredTarget.current, desiredPos.current);
    flightStartPos.current.copy(camera.position);
    const travelDist = camera.position.distanceTo(desiredPos.current);
    arcHeight.current = reducedMotion ? 0 : Math.min(7.5, Math.max(0, (travelDist - 12) * 0.16));
    flightProgress.current = 0;
    userTookOver.current = false;
    isAnimating.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, lanternMode, playingJourney, mode, idToIndex, size.width, size.height, reducedMotion]);

  // Gently frame life stage in Helix mode
  useEffect(() => {
    if (mode !== "helix" || !activeLifeStage || selectedId != null) return;
    const stage = data.lifeStages.find((s) => s.id === activeLifeStage);
    if (!stage) return;
    desiredTarget.current.set(0, stage.cameraY, 0);
    desiredPos.current.set(0, stage.cameraY + 3.5, 34);
    arcHeight.current = 0;
    flightProgress.current = 0;
    userTookOver.current = false;
    isAnimating.current = true;
  }, [activeLifeStage, mode, data.lifeStages, selectedId]);

  // Frame active motif in Ullurai mode
  useEffect(() => {
    if (mode !== "ullurai" || !activeMotif || selectedId != null) return;
    const motif = data.ulluraiMotifs.find((m) => m.id === activeMotif);
    if (!motif) return;
    desiredTarget.current.set(motif.pos[0] * 0.55, 1.5, motif.pos[2] * 0.4);
    desiredPos.current.set(motif.pos[0] * 0.65, 9.5, 31);
    arcHeight.current = 0;
    flightProgress.current = 0;
    userTookOver.current = false;
    isAnimating.current = true;
  }, [activeMotif, mode, data.ulluraiMotifs, selectedId]);

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    const delta = Math.min(rawDelta, 0.05);

    // Keep tracking selected node live if it drifts (e.g., Gravity Wells) before user orbits
    if (controls && selectedId != null && !userTookOver.current) {
      const idx = idToIndex.get(selectedId);
      if (idx != null) {
        const posArr = livePositionsRef.current;
        const nx = posArr[idx * 3];
        const ny = posArr[idx * 3 + 1];
        const nz = posArr[idx * 3 + 2];
        const prevDist = liveNodeVec.current.distanceTo(projVec.current.set(nx, ny, nz));
        if (prevDist > 0.25 && !isAnimating.current) {
          computeFramedTarget(nx, ny, nz, desiredTarget.current, desiredPos.current);
          isAnimating.current = true;
        }
        liveNodeVec.current.set(nx, ny, nz);
      }
    }

    if (controls && isAnimating.current) {
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-delta * 4.5);
      flightProgress.current = Math.min(1, flightProgress.current + delta * 1.45);
      const lift = Math.sin(flightProgress.current * Math.PI) * arcHeight.current;
      camera.position.lerp(
        projVec.current.set(desiredPos.current.x, desiredPos.current.y + lift, desiredPos.current.z),
        alpha
      );
      controls.target.lerp(desiredTarget.current, alpha);
      controls.update();
      if (
        camera.position.distanceTo(desiredPos.current) < 0.12 &&
        controls.target.distanceTo(desiredTarget.current) < 0.12
      ) {
        isAnimating.current = false;
      }
    }

    // Update projected 2D clickable pins & steady hover card directly via DOM style (zero React re-renders)
    const isMobile = size.width < 768;
    const safeTop = 88;
    const safeBottom = size.height - (isMobile ? 164 : 124);
    const safeLeft = 16;
    const safeRight = selectedId != null && !isMobile ? size.width - 462 : size.width - 18;
    const placed = placedBoxes.current;
    placed.length = 0;

    // 1. Selected chapter clickable floating pin
    const pin = focusPinRef.current;
    if (pin) {
      if (selectedId == null || lanternMode) {
        pin.style.opacity = "0";
        pin.style.pointerEvents = "none";
      } else {
        const idx = idToIndex.get(selectedId);
        if (idx != null) {
          const posArr = livePositionsRef.current;
          projVec.current.set(posArr[idx * 3], posArr[idx * 3 + 1] + 1.55, posArr[idx * 3 + 2]);
          projVec.current.project(camera);
          const behind = projVec.current.z > 1 || projVec.current.z < -1;
          const sx = (projVec.current.x * 0.5 + 0.5) * size.width;
          const sy = (-projVec.current.y * 0.5 + 0.5) * size.height;
          if (behind || sx < -40 || sx > size.width + 40 || sy < -40 || sy > size.height + 40) {
            pin.style.opacity = "0";
            pin.style.pointerEvents = "none";
          } else {
            const cx = THREE.MathUtils.clamp(sx, safeLeft + 88, Math.max(safeLeft + 88, safeRight - 88));
            const cy = THREE.MathUtils.clamp(sy, safeTop + 34, Math.max(safeTop + 34, safeBottom));
            pin.style.opacity = "1";
            pin.style.pointerEvents = "auto";
            pin.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -100%)`;
            placed.push({ x: cx, y: cy - 18 });
          }
        }
      }
    }

    // 2. Steady clickable Athikaram hover preview card anchored to projected 3D node
    const hoverCard = hoverCardRef.current;
    if (hoverCard) {
      const showPreview = previewNodeId != null && !lanternMode && previewNodeId !== selectedId;
      if (!showPreview) {
        hoverCard.style.opacity = "0";
        hoverCard.style.pointerEvents = "none";
      } else {
        const idx = idToIndex.get(previewNodeId);
        if (idx != null) {
          const posArr = livePositionsRef.current;
          projVec.current.set(posArr[idx * 3], posArr[idx * 3 + 1], posArr[idx * 3 + 2]);
          projVec.current.project(camera);
          const behind = projVec.current.z > 1 || projVec.current.z < -1;
          if (behind) {
            hoverCard.style.opacity = "0";
            hoverCard.style.pointerEvents = "none";
          } else {
            const cardW = 264;
            const cardH = 210;
            const sx = (projVec.current.x * 0.5 + 0.5) * size.width;
            const sy = (-projVec.current.y * 0.5 + 0.5) * size.height;
            // Place cleanly beside the node (flip left if right side runs close to drawer/edge)
            const preferLeft = sx + 22 + cardW > safeRight;
            const rawX = preferLeft ? sx - cardW - 20 : sx + 20;
            const rawY = sy - cardH * 0.45;
            const cx = THREE.MathUtils.clamp(rawX, safeLeft, Math.max(safeLeft, safeRight - cardW));
            const cy = THREE.MathUtils.clamp(rawY, safeTop, Math.max(safeTop, safeBottom - cardH));
            hoverCard.style.opacity = "1";
            hoverCard.style.pointerEvents = "auto";
            hoverCard.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
          }
        }
      }
    }

    // 3. Up to 6 clickable connected-neighbor mini-pins with collision avoidance
    const showNeighbors = selectedId != null && !lanternMode && !isMobile;
    for (let i = 0; i < 6; i++) {
      const el = neighborPinRefs.current[i];
      if (!el) continue;
      const neighbor = showNeighbors ? connectedChapters[i] : undefined;
      if (!neighbor) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        continue;
      }
      const nIdx = idToIndex.get(neighbor.id);
      if (nIdx == null) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        continue;
      }
      const posArr = livePositionsRef.current;
      projVec.current.set(posArr[nIdx * 3], posArr[nIdx * 3 + 1] + 0.95, posArr[nIdx * 3 + 2]);
      projVec.current.project(camera);
      const behind = projVec.current.z > 1 || projVec.current.z < -1;
      const sx = (projVec.current.x * 0.5 + 0.5) * size.width;
      const sy = (-projVec.current.y * 0.5 + 0.5) * size.height;
      const inBounds =
        !behind &&
        sx >= safeLeft + 46 &&
        sx <= safeRight - 46 &&
        sy >= safeTop + 26 &&
        sy <= safeBottom;
      let collides = false;
      if (inBounds) {
        for (let p = 0; p < placed.length; p++) {
          if (Math.abs(sx - placed[p].x) < 118 && Math.abs(sy - placed[p].y) < 34) {
            collides = true;
            break;
          }
        }
      }
      if (!inBounds || collides) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
      } else {
        el.style.opacity = "0.94";
        el.style.pointerEvents = "auto";
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
        placed.push({ x: sx, y: sy });
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      rotateSpeed={0.72}
      zoomSpeed={0.85}
      panSpeed={0.6}
      minDistance={5.5}
      maxDistance={98}
      onStart={() => {
        isAnimating.current = false;
        userTookOver.current = true;
        onUserOrbitStart?.();
      }}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
    />
  );
}

function SceneThemeSync({ theme }: { theme: ThemeId }) {
  const palette = THEMES[theme];
  const { scene } = useThree();
  const bgColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    bgColor.set(palette.canvasBg);
    scene.background = bgColor.clone();
    scene.fog = new THREE.Fog(palette.fogColor, palette.fogNear, palette.fogFar);
  }, [palette, scene, bgColor]);

  return null;
}

export default function UniverseCanvas(props: UniverseCanvasProps) {
  const {
    data,
    mode,
    lens,
    theme,
    selectedId,
    hoveredId,
    previewNodeId,
    connectedChapters,
    hoverCardRef,
    activeLifeStage,
    virtueWeights,
    activeMotif,
    searchHighlightIds,
    moodHighlightIds,
    concordanceArcs,
    concordanceHighlightIds,
    concordanceIntersectionIds,
    concordanceSecondaryIds,
    trailIds,
    lanternMode,
    selectedKural,
    intraLinks,
    kuralWeights,
    activeSeer,
    activeSeerCounts,
    reciting,
    playingJourney,
    exportProjectionRef,
    onUserOrbitStart,
    resetSignal,
    reducedMotion,
    onSelectNode,
    onSelectKural,
    onHoverNode,
    onSelectMotif,
  } = props;

  const palette = THEMES[theme];
  const [contextLost, setContextLost] = useState(false);
  const focusPinRef = useRef<HTMLButtonElement | null>(null);
  const neighborPinRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lanternLabelRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Shared Float32Array updated every frame by NodesAndLinks and read live by CameraRig
  const livePositionsRef = useRef<Float32Array>(
    (() => {
      const arr = new Float32Array(data.nodes.length * 3);
      data.nodes.forEach((n, i) => {
        arr[i * 3] = n.coords.universe[0];
        arr[i * 3 + 1] = n.coords.universe[1];
        arr[i * 3 + 2] = n.coords.universe[2];
      });
      return arr;
    })()
  );

  const selectedNode = useMemo(
    () => (selectedId != null ? data.nodes.find((n) => n.id === selectedId) ?? null : null),
    [selectedId, data.nodes]
  );

  const selectedNodeIndex = useMemo(
    () => (selectedId != null ? data.nodes.findIndex((n) => n.id === selectedId) : -1),
    [selectedId, data.nodes]
  );

  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: MODE_CAMERAS.universe.pos, fov: 46, near: 0.2, far: 260 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          alpha: false,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          const onLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const onRestored = () => setContextLost(false);
          dom.addEventListener("webglcontextlost", onLost, false);
          dom.addEventListener("webglcontextrestored", onRestored, false);
        }}
        onPointerMissed={() => onHoverNode(null)}
        style={{ touchAction: "none" }}
      >
        <SceneThemeSync theme={theme} />

        {/* Balanced lighting suited to both dark cosmic & light palm-leaf palettes */}
        <ambientLight intensity={palette.isLight ? 0.92 : 0.62} />
        <directionalLight position={[18, 30, 24]} intensity={palette.isLight ? 1.1 : 1.0} />
        <pointLight position={[-18, 12, 12]} intensity={palette.isLight ? 0.45 : 1.2} color={palette.paal.aram} distance={85} />
        <pointLight position={[16, -6, -12]} intensity={palette.isLight ? 0.4 : 1.1} color={palette.paal.porul} distance={85} />
        <pointLight position={[4, 18, 14]} intensity={palette.isLight ? 0.35 : 0.9} color={palette.paal.inbam} distance={75} />

        <UniverseBackdrop
          centers={data.meta.galaxyCenters}
          mode={mode}
          theme={theme}
          reducedMotion={reducedMotion}
        />

        <GravityGrid
          wells={data.gravityWells}
          virtueWeights={virtueWeights}
          mode={mode}
          theme={theme}
          reducedMotion={reducedMotion}
        />

        <UlluraiMirror
          motifs={data.ulluraiMotifs}
          activeMotif={activeMotif}
          mode={mode}
          theme={theme}
          reducedMotion={reducedMotion}
          onSelectMotif={onSelectMotif}
        />

        <NodesAndLinks
          data={data}
          mode={mode}
          lens={lens}
          theme={theme}
          selectedId={selectedId}
          hoveredId={hoveredId}
          activeLifeStage={activeLifeStage}
          virtueWeights={virtueWeights}
          activeMotif={activeMotif}
          searchHighlightIds={searchHighlightIds}
          moodHighlightIds={moodHighlightIds}
          concordanceArcs={concordanceArcs}
          concordanceHighlightIds={concordanceHighlightIds}
          concordanceIntersectionIds={concordanceIntersectionIds}
          concordanceSecondaryIds={concordanceSecondaryIds}
          trailIds={trailIds}
          livePositionsRef={livePositionsRef}
          reducedMotion={reducedMotion}
          onSelectNode={onSelectNode}
          onHoverNode={onHoverNode}
        />

        <LanternOrbit
          node={selectedNode}
          active={lanternMode}
          selectedKural={selectedKural}
          intraLinks={intraLinks}
          kuralWeights={kuralWeights}
          activeSeer={activeSeer}
          activeSeerCounts={activeSeerCounts}
          reciting={reciting}
          livePositionsRef={livePositionsRef}
          nodeIndex={selectedNodeIndex}
          theme={theme}
          reducedMotion={reducedMotion}
          labelRefs={lanternLabelRefs}
          onSelectKural={onSelectKural}
        />

        <CameraRig
          data={data}
          mode={mode}
          selectedId={selectedId}
          previewNodeId={previewNodeId}
          connectedChapters={connectedChapters}
          lanternMode={lanternMode}
          playingJourney={playingJourney}
          activeLifeStage={activeLifeStage}
          activeMotif={activeMotif}
          resetSignal={resetSignal}
          reducedMotion={reducedMotion}
          livePositionsRef={livePositionsRef}
          focusPinRef={focusPinRef}
          hoverCardRef={hoverCardRef}
          neighborPinRefs={neighborPinRefs}
          exportProjectionRef={exportProjectionRef}
          onUserOrbitStart={onUserOrbitStart}
        />
      </Canvas>

      {/* Projected 2D clickable badges orbiting the 10 Kurals in Lantern Close-Up mode */}
      {Array.from({ length: 10 }, (_, i) => {
        const kNum = selectedNode ? selectedNode.kuralStart + i : i + 1;
        const isCurrent = selectedKural === kNum;
        return (
          <button
            key={i}
            type="button"
            ref={(el) => {
              lanternLabelRefs.current[i] = el;
            }}
            onClick={() => onSelectKural(kNum)}
            aria-label={`Select Kural ${kNum}`}
            className={`glass-panel-strong focus-ring fixed left-0 top-0 z-20 cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${
              isCurrent ? "ring-2 ring-[var(--accent)] text-[var(--accent)]" : "opacity-90 hover:opacity-100"
            }`}
            style={{ opacity: 0, pointerEvents: "none" }}
          >
            #{kNum}
          </button>
        );
      })}

      {/* Up to 6 clickable connected-neighbor mini-pins for effortless star-to-star hopping */}
      {Array.from({ length: 6 }, (_, i) => {
        const neighbor = connectedChapters[i];
        return (
          <button
            key={neighbor ? `nb-${neighbor.id}` : `nb-slot-${i}`}
            type="button"
            ref={(el) => {
              neighborPinRefs.current[i] = el;
            }}
            onClick={() => neighbor && onSelectNode(neighbor.id)}
            aria-label={neighbor ? `Jump to Athikaram ${neighbor.id}: ${neighbor.english}` : undefined}
            className="glass-panel focus-ring fixed left-0 top-0 z-10 hidden cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-opacity duration-150 hover:ring-1 hover:ring-[var(--accent)] active:scale-95 md:flex"
            style={{ opacity: 0, pointerEvents: "none" }}
          >
            {neighbor && (
              <>
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: palette.paal[neighbor.paalKey] }}
                  aria-hidden="true"
                />
                <span className="opacity-65">#{neighbor.id}</span>
                <span className="font-tamil whitespace-nowrap font-semibold">
                  {neighbor.tamil}
                </span>
              </>
            )}
          </button>
        );
      })}

      {/* Clickable floating mini-pin locked onto the live selected 3D node */}
      <button
        ref={focusPinRef}
        type="button"
        onClick={() => selectedNode && onSelectNode(selectedNode.id)}
        aria-label={selectedNode ? `Focus Athikaram ${selectedNode.id}: ${selectedNode.english}` : undefined}
        className="glass-panel-strong focus-ring fixed left-0 top-0 z-10 flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-xs transition-opacity duration-200 hover:ring-1 hover:ring-[var(--accent)] active:scale-95"
        style={{ opacity: 0, pointerEvents: "none" }}
      >
        {selectedNode && (
          <>
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: palette.paal[selectedNode.paalKey] }}
              aria-hidden="true"
            />
            <span className="font-tamil whitespace-nowrap font-bold">
              {selectedNode.tamil}
            </span>
            <span className="hidden whitespace-nowrap text-[11px] opacity-70 sm:inline">
              · {selectedNode.english}
            </span>
          </>
        )}
      </button>

      {contextLost && (
        <div
          className="glass-panel-strong absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 p-6 text-center"
          role="alert"
        >
          <p className="font-tamil text-lg font-semibold">WebGL சூழல் மீட்டமைக்கப்படுகிறது…</p>
          <p className="max-w-sm text-sm opacity-80">
            Graphics context was interrupted. Waiting for automatic recovery or refresh the page.
          </p>
        </div>
      )}
    </div>
  );
}
