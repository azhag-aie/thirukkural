"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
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
import { THEMES } from "@/lib/themes";
import {
  computeGravityTarget,
  getDominantVirtue,
  isChapterDetachedWeighted,
} from "@/lib/gravity";

interface NodesAndLinksProps {
  data: UniverseIndex;
  mode: ViewMode;
  lens: LensMode;
  theme: ThemeId;
  selectedId: number | null;
  hoveredId: number | null;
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
  livePositionsRef: React.MutableRefObject<Float32Array>;
  reducedMotion: boolean;
  onSelectNode: (id: number) => void;
  onHoverNode: (id: number | null) => void;
}

export default function NodesAndLinks({
  data,
  mode,
  lens,
  theme,
  selectedId,
  hoveredId,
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
  livePositionsRef,
  reducedMotion,
  onSelectNode,
  onHoverNode,
}: NodesAndLinksProps) {
  const { gl, camera, size } = useThree();
  const palette = THEMES[theme];
  const count = data.nodes.length;
  const coreRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);
  const hitRef = useRef<THREE.InstancedMesh>(null);
  const lineRef = useRef<THREE.LineSegments>(null);
  const focusArcRef = useRef<THREE.LineSegments>(null);
  const beaconGroupRef = useRef<THREE.Group>(null);
  const beaconRingARef = useRef<THREE.Mesh>(null);
  const beaconRingBRef = useRef<THREE.Mesh>(null);
  const trailLineRef = useRef<THREE.LineSegments>(null);
  const downPos = useRef<{ x: number; y: number; pointerType: string } | null>(null);
  const lastHoveredRef = useRef<number | null>(null);
  const lastMeshClickTs = useRef(0);
  const pickVec = useMemo(() => new THREE.Vector3(), []);
  const hitWorldSphere = useMemo(() => new THREE.Sphere(new THREE.Vector3(0, 0, 0), 72), []);

  // Reusable per-frame temporaries (zero allocations inside useFrame)
  const tempObj = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  const tempColorB = useMemo(() => new THREE.Color(), []);
  const arcColor = useMemo(() => new THREE.Color(), []);
  const dimColor = useMemo(() => new THREE.Color(), []);
  const whiteColor = useMemo(() => new THREE.Color("#ffffff"), []);
  const bothColor = useMemo(() => new THREE.Color("#fbbf24"), []);
  const secondaryColor = useMemo(() => new THREE.Color("#38bdf8"), []);
  const spreadLowColor = useMemo(() => new THREE.Color("#14b8a6"), []);
  const spreadHighColor = useMemo(() => new THREE.Color("#f59e0b"), []);
  const gravityScratch = useMemo(() => ({ x: 0, y: 0, z: 0 }), []);

  // Persistent node simulation buffers (aliased into shared livePositionsRef)
  const currentPos = livePositionsRef.current;

  const currentScale = useMemo(() => new Float32Array(count).fill(1), [count]);

  const driftDirs = useMemo(() => {
    const arr = new Float32Array(count * 3);
    data.nodes.forEach((n, i) => {
      const a = n.id * 2.399963;
      const x = Math.cos(a);
      const z = Math.sin(a);
      const y = 0.55 + ((n.id % 7) / 7) * 0.65;
      const len = Math.hypot(x, y, z) || 1;
      arr[i * 3] = x / len;
      arr[i * 3 + 1] = y / len;
      arr[i * 3 + 2] = z / len;
    });
    return arr;
  }, [count, data.nodes]);

  const idToIndex = useMemo(() => {
    const m = new Map<number, number>();
    data.nodes.forEach((n, i) => m.set(n.id, i));
    return m;
  }, [data.nodes]);

  const virtueChapterSet = useMemo(
    () => new Set(data.gravityWells.map((v) => v.chapterId)),
    [data.gravityWells]
  );

  const motifById = useMemo(
    () => new Map(data.ulluraiMotifs.map((m) => [m.id, m])),
    [data.ulluraiMotifs]
  );

  const motifChapterSets = useMemo(() => {
    const map = new Map<MotifId, Set<number>>();
    data.ulluraiMotifs.forEach((m) => map.set(m.id, new Set(m.chapterIds)));
    return map;
  }, [data.ulluraiMotifs]);

  const stageChapterSet = useMemo(() => {
    if (!activeLifeStage) return null;
    const st = data.lifeStages.find((s) => s.id === activeLifeStage);
    return st ? new Set(st.chapters) : null;
  }, [activeLifeStage, data.lifeStages]);

  // Neighbor lookup for Neighborhood Spotlight when a node is selected
  const selectedNeighborSet = useMemo(() => {
    if (selectedId == null) return null;
    const set = new Set<number>([selectedId]);
    if (mode === "universe") {
      for (const l of data.conceptLinks) {
        if (l.source === selectedId) set.add(l.target);
        if (l.target === selectedId) set.add(l.source);
      }
    } else if (mode === "gravity") {
      for (const e of data.gravityEdges) {
        if ((virtueWeights[e.virtueId] ?? 1) < 0.05) continue;
        if (e.source === selectedId) set.add(e.target);
        if (e.target === selectedId) set.add(e.source);
      }
    } else if (mode === "ullurai") {
      const selNode = data.nodes[idToIndex.get(selectedId) ?? 0];
      for (const mId of selNode.motifs) {
        motifChapterSets.get(mId)?.forEach((c) => set.add(c));
      }
    } else if (mode === "helix") {
      for (const [s, t] of data.helixRungs) {
        if (s === selectedId) set.add(t);
        if (t === selectedId) set.add(s);
      }
      if (selectedId > 1) set.add(selectedId - 1);
      if (selectedId < 133) set.add(selectedId + 1);
    }
    return set;
  }, [selectedId, mode, data, idToIndex, virtueWeights, motifChapterSets]);

  const coreGeometry = useMemo(() => new THREE.IcosahedronGeometry(0.5, 2), []);
  const haloGeometry = useMemo(() => new THREE.SphereGeometry(0.95, 14, 14), []);
  // Tighter invisible hit sphere prevents overlap across clustered galaxies/modes
  const hitGeometry = useMemo(() => new THREE.SphereGeometry(0.72, 8, 8), []);
  const hitMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      }),
    []
  );

  // Breadcrumb trail LineSegments (Star-to-Star hop path)
  const MAX_TRAIL_SEGMENTS = 12;
  const trailPositions = useMemo(() => new Float32Array(MAX_TRAIL_SEGMENTS * 2 * 3), []);
  const trailGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
    geo.setDrawRange(0, 0);
    return geo;
  }, [trailPositions]);
  const trailMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: "#fbbf24",
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    []
  );

  const coreMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.28,
        metalness: 0.22,
        emissive: new THREE.Color("#111827"),
        emissiveIntensity: 0.55,
      }),
    []
  );

  const haloMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0.42 },
          uPower: { value: 3.1 },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vColor;
          void main() {
            #ifdef USE_INSTANCING_COLOR
              vColor = instanceColor;
            #else
              vColor = vec3(1.0);
            #endif
            vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          uniform float uPower;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec3 vColor;
          void main() {
            float rim = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
            float glow = pow(rim, uPower) * uOpacity;
            if (glow < 0.01) discard;
            gl_FragColor = vec4(vColor, glow);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    haloMaterial.blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    haloMaterial.uniforms.uOpacity.value = palette.isLight ? 0.18 : 0.42;
    haloMaterial.uniforms.uPower.value = palette.isLight ? 3.5 : 3.1;
    haloMaterial.needsUpdate = true;
    coreMaterial.emissiveIntensity = palette.isLight ? 0.12 : 0.42;
    coreMaterial.needsUpdate = true;
  }, [palette.isLight, haloMaterial, coreMaterial]);

  // Max segment count across all 4 modes (raised for continuous multi-well gravity edges)
  const MAX_SEGMENTS = 420;
  const linePositions = useMemo(() => new Float32Array(MAX_SEGMENTS * 2 * 3), []);
  const lineColors = useMemo(() => new Float32Array(MAX_SEGMENTS * 2 * 3), []);
  const lineGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(lineColors, 3));
    geo.setDrawRange(0, 0);
    return geo;
  }, [linePositions, lineColors]);

  const lineMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    []
  );

  useEffect(() => {
    lineMaterial.blending = THREE.NormalBlending;
    lineMaterial.opacity = palette.linkOpacity;
    lineMaterial.needsUpdate = true;
  }, [palette, lineMaterial]);

  // Dedicated smooth curved Bézier arcs for focused node connections in Universe mode
  const MAX_FOCUS_ARCS = 36;
  const ARC_SEGMENTS = 16;
  const focusArcPositions = useMemo(
    () => new Float32Array(MAX_FOCUS_ARCS * ARC_SEGMENTS * 2 * 3),
    []
  );
  const focusArcColors = useMemo(
    () => new Float32Array(MAX_FOCUS_ARCS * ARC_SEGMENTS * 2 * 3),
    []
  );
  const focusArcGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(focusArcPositions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(focusArcColors, 3));
    geo.setDrawRange(0, 0);
    return geo;
  }, [focusArcPositions, focusArcColors]);

  const focusArcMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    focusArcMaterial.blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    focusArcMaterial.opacity = palette.isLight ? 0.78 : 0.88;
    focusArcMaterial.needsUpdate = true;
  }, [palette.isLight, focusArcMaterial]);

  // Hover overrides open selection so hovering another node previews its curved arcs live
  const focusNodeId = hoveredId ?? selectedId;

  // Top 50 strongest bridges for calm idle Universe web
  const topUniverseLinks = useMemo(
    () => [...data.conceptLinks].sort((a, b) => b.weight - a.weight).slice(0, 50),
    [data.conceptLinks]
  );

  // Curved focus arcs: live concordance rays override default conceptLinks across all 4 modes
  const hasConcordance = concordanceHighlightIds != null;
  const focusArcEdges = useMemo(() => {
    if (concordanceArcs.length > 0) {
      const bothHex = palette.isLight ? "#b45309" : "#fbbf24";
      const secHex = palette.isLight ? "#0284c7" : "#38bdf8";
      const arcs: Array<{
        aIdx: number;
        bIdx: number;
        colorA: string;
        colorB: string;
        weight: number;
      }> = [];
      for (const ca of concordanceArcs) {
        const aIdx = idToIndex.get(ca.source);
        const bIdx = idToIndex.get(ca.target);
        if (aIdx == null || bIdx == null) continue;
        if (ca.kind === "both") {
          arcs.push({ aIdx, bIdx, colorA: bothHex, colorB: bothHex, weight: 1.4 });
        } else if (ca.kind === "secondary") {
          arcs.push({ aIdx, bIdx, colorA: secHex, colorB: secHex, weight: 1.0 });
        } else {
          arcs.push({
            aIdx,
            bIdx,
            colorA: palette.paal[data.nodes[aIdx].paalKey],
            colorB: palette.paal[data.nodes[bIdx].paalKey],
            weight: 1.1,
          });
        }
      }
      return arcs.slice(0, MAX_FOCUS_ARCS);
    }
    if (mode !== "universe" || focusNodeId == null) return [];
    const arcs: Array<{
      aIdx: number;
      bIdx: number;
      colorA: string;
      colorB: string;
      weight: number;
    }> = [];
    for (const link of data.conceptLinks) {
      if (link.source !== focusNodeId && link.target !== focusNodeId) continue;
      const aIdx = idToIndex.get(link.source);
      const bIdx = idToIndex.get(link.target);
      if (aIdx == null || bIdx == null) continue;
      arcs.push({
        aIdx,
        bIdx,
        colorA: palette.paal[data.nodes[aIdx].paalKey],
        colorB: palette.paal[data.nodes[bIdx].paalKey],
        weight: link.weight,
      });
    }
    return arcs.slice(0, MAX_FOCUS_ARCS);
  }, [concordanceArcs, mode, focusNodeId, data.conceptLinks, data.nodes, idToIndex, palette.isLight, palette.paal]);

  // Precompute active edge lists per mode (calm background links)
  const activeEdges = useMemo(() => {
    const list: Array<{
      aIdx: number;
      bPos?: [number, number, number];
      bIdx?: number;
      colorHex: string;
      intensity: number;
    }> = [];

    if (mode === "universe") {
      const hasFocus = focusNodeId != null || hasConcordance;
      for (const link of topUniverseLinks) {
        if (!hasConcordance && hasFocus && (link.source === focusNodeId || link.target === focusNodeId)) continue;
        const aIdx = idToIndex.get(link.source);
        const bIdx = idToIndex.get(link.target);
        if (aIdx == null || bIdx == null) continue;
        list.push({
          aIdx,
          bIdx,
          colorHex: palette.isLight ? "#64748b" : "#94a3b8",
          intensity: hasFocus ? 0.18 : 0.72,
        });
      }
    } else if (mode === "helix") {
      for (const [s, t] of data.helixRungs) {
        const aIdx = idToIndex.get(s);
        const bIdx = idToIndex.get(t);
        if (aIdx == null || bIdx == null) continue;
        const na = data.nodes[aIdx];
        const inStage = !stageChapterSet || stageChapterSet.has(s) || stageChapterSet.has(t);
        const focused = focusNodeId == null || s === focusNodeId || t === focusNodeId;
        list.push({
          aIdx,
          bIdx,
          colorHex: palette.paal[na.paalKey],
          intensity: !inStage ? 0.12 : focused ? 0.95 : 0.22,
        });
      }
    } else if (mode === "gravity") {
      for (const edge of data.gravityEdges) {
        const vw = virtueWeights[edge.virtueId] ?? 1;
        if (vw < 0.05) continue;
        const aIdx = idToIndex.get(edge.source);
        const bIdx = idToIndex.get(edge.target);
        if (aIdx == null || bIdx == null) continue;
        const well = data.gravityWells.find((w) => w.id === edge.virtueId);
        const targetNode = data.nodes[bIdx];
        if (isChapterDetachedWeighted(targetNode.dependencies, virtueWeights)) continue;
        const isDom = getDominantVirtue(targetNode.dependencies, virtueWeights) === edge.virtueId;
        const focused = focusNodeId == null || edge.source === focusNodeId || edge.target === focusNodeId;
        list.push({
          aIdx,
          bIdx,
          colorHex: well?.color ?? "#f59e0b",
          intensity: focused
            ? (isDom ? 0.55 + edge.weight * 0.4 : 0.22 + edge.weight * 0.2) * (0.35 + vw * 0.65)
            : 0.14,
        });
      }
    } else if (mode === "ullurai") {
      for (const m of data.ulluraiMotifs) {
        const isActive = !activeMotif || activeMotif === m.id;
        for (const chId of m.chapterIds) {
          const aIdx = idToIndex.get(chId);
          if (aIdx == null) continue;
          const focused = focusNodeId == null || chId === focusNodeId;
          list.push({
            aIdx,
            bPos: m.pos,
            colorHex: m.color,
            intensity: activeMotif === m.id ? (focused ? 0.95 : 0.35) : isActive && focused ? 0.52 : 0.1,
          });
        }
      }
    }

    return list.slice(0, MAX_SEGMENTS);
  }, [
    mode,
    data,
    topUniverseLinks,
    idToIndex,
    focusNodeId,
    palette,
    hasConcordance,
    stageChapterSet,
    virtueWeights,
    activeMotif,
  ]);

  // Explicit disposal on unmount
  useEffect(() => {
    return () => {
      coreGeometry.dispose();
      haloGeometry.dispose();
      hitGeometry.dispose();
      hitMaterial.dispose();
      coreMaterial.dispose();
      haloMaterial.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      focusArcGeometry.dispose();
      focusArcMaterial.dispose();
      trailGeometry.dispose();
      trailMaterial.dispose();
    };
  }, [
    coreGeometry,
    haloGeometry,
    hitGeometry,
    hitMaterial,
    coreMaterial,
    haloMaterial,
    lineGeometry,
    lineMaterial,
    focusArcGeometry,
    focusArcMaterial,
    trailGeometry,
    trailMaterial,
  ]);

  // Update node colors & materials imperatively whenever selection/filter/theme changes
  useEffect(() => {
    const core = coreRef.current;
    const halo = haloRef.current;
    if (!core || !halo) return;

    dimColor.set(palette.paalDim);
    bothColor.set(palette.isLight ? "#b45309" : "#fbbf24");
    secondaryColor.set(palette.isLight ? "#0284c7" : "#38bdf8");
    spreadLowColor.set(palette.isLight ? "#0f766e" : "#14b8a6");
    spreadHighColor.set(palette.isLight ? "#b45309" : "#f59e0b");
    const activeMotifSet = activeMotif ? motifChapterSets.get(activeMotif) ?? null : null;
    const activeMotifColor = activeMotif ? motifById.get(activeMotif)?.color : null;

    data.nodes.forEach((n, i) => {
      const isSelected = selectedId === n.id;
      const isHovered = hoveredId === n.id;
      const isSearchHit = !searchHighlightIds || searchHighlightIds.has(n.id);
      const isMoodHit = !moodHighlightIds || moodHighlightIds.has(n.id);
      const isConcordanceHit = !concordanceHighlightIds || concordanceHighlightIds.has(n.id);
      const isConcordanceBoth = Boolean(concordanceIntersectionIds?.has(n.id));
      const isConcordanceSecondary = Boolean(concordanceSecondaryIds?.has(n.id));
      const isStageHit = mode !== "helix" || !stageChapterSet || stageChapterSet.has(n.id);
      const isMotifHit = mode !== "ullurai" || !activeMotifSet || activeMotifSet.has(n.id);
      // Bypass single-node neighbor dimming when concordance portal is active across all Paals
      const isNeighborHit = hasConcordance || !selectedNeighborSet || selectedNeighborSet.has(n.id);
      const isVirtueDisabled =
        mode === "gravity" &&
        data.gravityWells.some((w) => w.chapterId === n.id && (virtueWeights[w.id] ?? 1) < 0.08);
      const isDetached = mode === "gravity" && isChapterDetachedWeighted(n.dependencies, virtueWeights);

      if (mode === "universe" && lens === "spread") {
        const norm = THREE.MathUtils.clamp(((n.spread ?? 0.85) - 0.69) / 0.24, 0, 1);
        tempColor.copy(spreadLowColor).lerp(spreadHighColor, norm);
      } else if (mode === "universe" && lens === "voice") {
        if (n.domVoice === "mv") tempColor.set(palette.paal.aram);
        else if (n.domVoice === "kl") tempColor.set(palette.paal.porul);
        else tempColor.copy(secondaryColor);
      } else {
        tempColor.set(palette.paal[n.paalKey]);
      }

      if (isConcordanceBoth) {
        tempColor.lerp(bothColor, palette.isLight ? 0.55 : 0.48);
      } else if (isConcordanceSecondary) {
        tempColor.lerp(secondaryColor, palette.isLight ? 0.52 : 0.45);
      } else if (mode === "ullurai" && activeMotifSet && activeMotifSet.has(n.id) && activeMotifColor) {
        tempColor.set(activeMotifColor);
      } else if (isVirtueDisabled) {
        tempColor.copy(dimColor);
      } else if (isDetached) {
        tempColor.lerp(whiteColor, palette.isLight ? 0.1 : 0.28);
      }

      const highlighted = isSelected || isHovered;
      const dimmed =
        (!isSearchHit || !isMoodHit || !isConcordanceHit || !isStageHit || !isMotifHit || !isNeighborHit) &&
        !highlighted;

      if (dimmed) {
        tempColor.lerp(dimColor, 0.8);
      } else if (highlighted) {
        tempColor.lerp(whiteColor, palette.isLight ? 0.06 : 0.14);
      }

      core.setColorAt(i, tempColor);
      halo.setColorAt(i, tempColor);
    });

    if (core.instanceColor) core.instanceColor.needsUpdate = true;
    if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
  }, [
    data.nodes,
    data.gravityWells,
    mode,
    lens,
    palette,
    selectedId,
    hoveredId,
    searchHighlightIds,
    moodHighlightIds,
    concordanceHighlightIds,
    concordanceIntersectionIds,
    concordanceSecondaryIds,
    hasConcordance,
    selectedNeighborSet,
    stageChapterSet,
    activeMotif,
    motifChapterSets,
    motifById,
    virtueWeights,
    tempColor,
    dimColor,
    whiteColor,
    bothColor,
    secondaryColor,
    spreadLowColor,
    spreadHighColor,
  ]);

  useFrame((state, rawDelta) => {
    const core = coreRef.current;
    const halo = haloRef.current;
    const lineSegs = lineRef.current;
    if (!core || !halo) return;

    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const lerpFactor = reducedMotion ? 1 : 1 - Math.exp(-delta * 4.4);
    const activeMotifSet = activeMotif ? motifChapterSets.get(activeMotif) ?? null : null;

    for (let i = 0; i < count; i++) {
      const node = data.nodes[i];
      const base = node.coords[mode];
      let tx = base[0];
      let ty = base[1];
      let tz = base[2];

      // Subtle living motion + continuous geodesic re-parenting in Gravity mode
      if (mode === "gravity") {
        const detached = computeGravityTarget(node, data.gravityWells, virtueWeights, gravityScratch);
        tx = gravityScratch.x;
        ty = gravityScratch.y;
        tz = gravityScratch.z;
        if (detached) {
          const driftDist = 5.5 + (node.id % 5) * 1.15;
          const wave = reducedMotion ? 0 : Math.sin(t * 0.9 + node.id) * 0.85;
          tx += driftDirs[i * 3] * (driftDist + wave);
          ty += driftDirs[i * 3 + 1] * (driftDist * 1.15 + wave * 0.6);
          tz += driftDirs[i * 3 + 2] * (driftDist + wave);
        }
      } else if (!reducedMotion) {
        if (mode === "universe") {
          ty += Math.sin(t * 0.25 + node.id * 0.4) * 0.22;
        } else if (mode === "ullurai") {
          ty += Math.sin(t * 0.8 + node.id * 0.55) * 0.2;
        }
      }

      const px = THREE.MathUtils.lerp(currentPos[i * 3], tx, lerpFactor);
      const py = THREE.MathUtils.lerp(currentPos[i * 3 + 1], ty, lerpFactor);
      const pz = THREE.MathUtils.lerp(currentPos[i * 3 + 2], tz, lerpFactor);
      currentPos[i * 3] = px;
      currentPos[i * 3 + 1] = py;
      currentPos[i * 3 + 2] = pz;

      const isSelected = selectedId === node.id;
      const isHovered = hoveredId === node.id;
      const isVirtueAnchor = mode === "gravity" && virtueChapterSet.has(node.id);
      const isSearchHit = !searchHighlightIds || searchHighlightIds.has(node.id);
      const isMoodHit = !moodHighlightIds || moodHighlightIds.has(node.id);
      const isConcordanceHit = !concordanceHighlightIds || concordanceHighlightIds.has(node.id);
      const isConcordanceBoth = Boolean(concordanceIntersectionIds?.has(node.id));
      const isStageHit = mode !== "helix" || !stageChapterSet || stageChapterSet.has(node.id);
      const isMotifHit = mode !== "ullurai" || !activeMotifSet || activeMotifSet.has(node.id);
      const isNeighborHit = hasConcordance || !selectedNeighborSet || selectedNeighborSet.has(node.id);

      let targetScale = 1.0;
      if (mode === "universe" && lens === "spread") {
        const normSpread = THREE.MathUtils.clamp(((node.spread ?? 0.85) - 0.69) / 0.24, 0, 1);
        targetScale = 0.88 + normSpread * 0.52;
      }
      if (isVirtueAnchor) targetScale = 1.68;
      if (isSelected) targetScale = 2.0;
      else if (isHovered) targetScale = 1.58;
      else if (isConcordanceBoth) targetScale = 1.52;
      else if (
        (searchHighlightIds && isSearchHit) ||
        (moodHighlightIds && isMoodHit) ||
        (concordanceHighlightIds && isConcordanceHit) ||
        (mode === "helix" && stageChapterSet && isStageHit) ||
        (mode === "ullurai" && activeMotifSet && isMotifHit) ||
        (!hasConcordance && selectedNeighborSet && isNeighborHit)
      ) {
        targetScale = 1.3;
      } else if (!isSearchHit || !isMoodHit || !isConcordanceHit || !isStageHit || !isMotifHit || !isNeighborHit) {
        targetScale = 0.58;
      }

      const s = THREE.MathUtils.lerp(currentScale[i], targetScale, lerpFactor);
      currentScale[i] = s;

      tempObj.position.set(px, py, pz);
      tempObj.scale.setScalar(s);
      tempObj.rotation.set(0, 0, 0);
      tempObj.updateMatrix();
      core.setMatrixAt(i, tempObj.matrix);

      if (hitRef.current) {
        const hitDimmed = !isSearchHit || !isMoodHit || !isConcordanceHit || !isStageHit || !isMotifHit || !isNeighborHit;
        tempObj.scale.setScalar(
          isSelected || isHovered ? Math.max(1.05, s * 0.95) : hitDimmed ? 0.62 : Math.max(0.88, s * 0.9)
        );
        tempObj.updateMatrix();
        hitRef.current.setMatrixAt(i, tempObj.matrix);
      }

      tempObj.scale.setScalar(s * (isSelected || isHovered ? 1.85 : isVirtueAnchor ? 1.7 : 1.4));
      tempObj.updateMatrix();
      halo.setMatrixAt(i, tempObj.matrix);
    }

    core.instanceMatrix.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
    if (hitRef.current) hitRef.current.instanceMatrix.needsUpdate = true;

    // Update pulsing double orbital SelectionBeacon at live selected node coords
    if (beaconGroupRef.current) {
      if (selectedId != null) {
        const sIdx = idToIndex.get(selectedId);
        if (sIdx != null) {
          beaconGroupRef.current.visible = true;
          beaconGroupRef.current.position.set(
            currentPos[sIdx * 3],
            currentPos[sIdx * 3 + 1],
            currentPos[sIdx * 3 + 2]
          );
          const pulse = reducedMotion ? 1 : 1 + Math.sin(t * 3.1) * 0.1;
          if (beaconRingARef.current) {
            beaconRingARef.current.scale.setScalar(pulse);
            if (!reducedMotion) beaconRingARef.current.rotation.z += delta * 0.65;
          }
          if (beaconRingBRef.current) {
            beaconRingBRef.current.scale.setScalar(pulse * 1.16);
            if (!reducedMotion) beaconRingBRef.current.rotation.y -= delta * 0.5;
          }
        }
      } else {
        beaconGroupRef.current.visible = false;
      }
    }

    // Update breadcrumb trail connecting visited nodes in order
    if (trailLineRef.current) {
      let tPtr = 0;
      for (let k = 0; k < trailIds.length - 1 && tPtr < MAX_TRAIL_SEGMENTS * 2; k++) {
        const aIdx = idToIndex.get(trailIds[k]);
        const bIdx = idToIndex.get(trailIds[k + 1]);
        if (aIdx == null || bIdx == null) continue;
        trailPositions[tPtr * 3] = currentPos[aIdx * 3];
        trailPositions[tPtr * 3 + 1] = currentPos[aIdx * 3 + 1];
        trailPositions[tPtr * 3 + 2] = currentPos[aIdx * 3 + 2];
        trailPositions[(tPtr + 1) * 3] = currentPos[bIdx * 3];
        trailPositions[(tPtr + 1) * 3 + 1] = currentPos[bIdx * 3 + 1];
        trailPositions[(tPtr + 1) * 3 + 2] = currentPos[bIdx * 3 + 2];
        tPtr += 2;
      }
      trailGeometry.setDrawRange(0, tPtr);
      (trailGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Update dynamic line segments from morphed node positions
    if (lineSegs) {
      let ptr = 0;
      for (let e = 0; e < activeEdges.length; e++) {
        const edge = activeEdges[e];
        const a3 = edge.aIdx * 3;
        linePositions[ptr * 3] = currentPos[a3];
        linePositions[ptr * 3 + 1] = currentPos[a3 + 1];
        linePositions[ptr * 3 + 2] = currentPos[a3 + 2];

        if (edge.bPos) {
          linePositions[(ptr + 1) * 3] = edge.bPos[0];
          linePositions[(ptr + 1) * 3 + 1] = edge.bPos[1];
          linePositions[(ptr + 1) * 3 + 2] = edge.bPos[2];
        } else if (edge.bIdx != null) {
          const b3 = edge.bIdx * 3;
          linePositions[(ptr + 1) * 3] = currentPos[b3];
          linePositions[(ptr + 1) * 3 + 1] = currentPos[b3 + 1];
          linePositions[(ptr + 1) * 3 + 2] = currentPos[b3 + 2];
        }

        tempColor.set(edge.colorHex).multiplyScalar(edge.intensity);
        lineColors[ptr * 3] = tempColor.r;
        lineColors[ptr * 3 + 1] = tempColor.g;
        lineColors[ptr * 3 + 2] = tempColor.b;
        lineColors[(ptr + 1) * 3] = tempColor.r;
        lineColors[(ptr + 1) * 3 + 1] = tempColor.g;
        lineColors[(ptr + 1) * 3 + 2] = tempColor.b;
        ptr += 2;
      }
      lineGeometry.setDrawRange(0, ptr);
      (lineGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (lineGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    // Update smooth curved Paal-to-Paal Bézier arcs for focused chapter in Universe mode
    if (focusArcRef.current) {
      let aPtr = 0;
      for (let e = 0; e < focusArcEdges.length; e++) {
        const arc = focusArcEdges[e];
        const a3 = arc.aIdx * 3;
        const b3 = arc.bIdx * 3;
        const ax = currentPos[a3];
        const ay = currentPos[a3 + 1];
        const az = currentPos[a3 + 2];
        const bx = currentPos[b3];
        const by = currentPos[b3 + 1];
        const bz = currentPos[b3 + 2];

        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5;
        const mz = (az + bz) * 0.5;
        const chord = Math.hypot(bx - ax, by - ay, bz - az);
        const lift = mode === "universe"
          ? Math.min(8.5, Math.max(1.8, chord * 0.22))
          : Math.min(5.2, Math.max(1.2, chord * 0.16));
        const cx = mx;
        const cy = my + lift;
        const cz = mz;

        tempColor.set(arc.colorA);
        tempColorB.set(arc.colorB);

        for (let s = 0; s < ARC_SEGMENTS; s++) {
          const t0 = s / ARC_SEGMENTS;
          const t1 = (s + 1) / ARC_SEGMENTS;
          const u0 = 1 - t0;
          const u1 = 1 - t1;

          focusArcPositions[aPtr * 3] = u0 * u0 * ax + 2 * u0 * t0 * cx + t0 * t0 * bx;
          focusArcPositions[aPtr * 3 + 1] = u0 * u0 * ay + 2 * u0 * t0 * cy + t0 * t0 * by;
          focusArcPositions[aPtr * 3 + 2] = u0 * u0 * az + 2 * u0 * t0 * cz + t0 * t0 * bz;
          arcColor.copy(tempColor).lerp(tempColorB, t0);
          focusArcColors[aPtr * 3] = arcColor.r;
          focusArcColors[aPtr * 3 + 1] = arcColor.g;
          focusArcColors[aPtr * 3 + 2] = arcColor.b;

          focusArcPositions[(aPtr + 1) * 3] = u1 * u1 * ax + 2 * u1 * t1 * cx + t1 * t1 * bx;
          focusArcPositions[(aPtr + 1) * 3 + 1] = u1 * u1 * ay + 2 * u1 * t1 * cy + t1 * t1 * by;
          focusArcPositions[(aPtr + 1) * 3 + 2] = u1 * u1 * az + 2 * u1 * t1 * cz + t1 * t1 * bz;
          arcColor.copy(tempColor).lerp(tempColorB, t1);
          focusArcColors[(aPtr + 1) * 3] = arcColor.r;
          focusArcColors[(aPtr + 1) * 3 + 1] = arcColor.g;
          focusArcColors[(aPtr + 1) * 3 + 2] = arcColor.b;

          aPtr += 2;
        }
      }
      focusArcGeometry.setDrawRange(0, aPtr);
      (focusArcGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (focusArcGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  });

  // Initialize hitRef matrices and covering boundingSphere so Three.js never drops early raycasts
  useEffect(() => {
    const hit = hitRef.current;
    if (!hit) return;
    for (let i = 0; i < count; i++) {
      tempObj.position.set(currentPos[i * 3], currentPos[i * 3 + 1], currentPos[i * 3 + 2]);
      tempObj.scale.setScalar(1);
      tempObj.rotation.set(0, 0, 0);
      tempObj.updateMatrix();
      hit.setMatrixAt(i, tempObj.matrix);
    }
    hit.instanceMatrix.needsUpdate = true;
    hit.boundingSphere = hitWorldSphere;
  }, [count, currentPos, tempObj, hitWorldSphere]);

  // Refresh boundingSphere after mode or virtue layout shifts settle
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (hitRef.current) {
        hitRef.current.computeBoundingSphere();
        if (hitRef.current.boundingSphere && hitRef.current.boundingSphere.radius < 48) {
          hitRef.current.boundingSphere.copy(hitWorldSphere);
        }
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [mode, virtueWeights, hitWorldSphere]);

  // Screen-space proximity picker (prioritizes visible/active nodes over dimmed background nodes)
  const filterStateRef = useRef({
    searchHighlightIds,
    moodHighlightIds,
    concordanceHighlightIds,
    stageChapterSet,
    activeMotif,
    selectedNeighborSet,
    mode,
  });
  filterStateRef.current = {
    searchHighlightIds,
    moodHighlightIds,
    concordanceHighlightIds,
    stageChapterSet,
    activeMotif,
    selectedNeighborSet,
    mode,
  };

  useEffect(() => {
    const dom = gl.domElement;

    const pickNearestNode = (clientX: number, clientY: number, isTouch: boolean): number | null => {
      const rect = dom.getBoundingClientRect();
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      const baseRadius = isTouch ? 34 : 24;
      const fs = filterStateRef.current;
      const activeMotifSet = fs.activeMotif ? motifChapterSets.get(fs.activeMotif) ?? null : null;

      let bestId: number | null = null;
      let bestScore = Infinity;

      for (let i = 0; i < count; i++) {
        const node = data.nodes[i];
        pickVec.set(currentPos[i * 3], currentPos[i * 3 + 1], currentPos[i * 3 + 2]);
        pickVec.project(camera);
        if (pickVec.z < -1 || pickVec.z > 1) continue;

        const sx = (pickVec.x * 0.5 + 0.5) * size.width;
        const sy = (-pickVec.y * 0.5 + 0.5) * size.height;
        const dist = Math.hypot(sx - lx, sy - ly);

        const isVisibleHit =
          (!fs.searchHighlightIds || fs.searchHighlightIds.has(node.id)) &&
          (!fs.moodHighlightIds || fs.moodHighlightIds.has(node.id)) &&
          (!fs.concordanceHighlightIds || fs.concordanceHighlightIds.has(node.id)) &&
          (fs.mode !== "helix" || !fs.stageChapterSet || fs.stageChapterSet.has(node.id)) &&
          (fs.mode !== "ullurai" || !activeMotifSet || activeMotifSet.has(node.id)) &&
          (fs.concordanceHighlightIds != null || !fs.selectedNeighborSet || fs.selectedNeighborSet.has(node.id));

        const radius = isVisibleHit ? baseRadius : baseRadius * 0.65;
        if (dist > radius) continue;

        // Visible/focused nodes beat dimmed background nodes; tie-break by distance then depth
        const score = (isVisibleHit ? 0 : 120) + dist + (pickVec.z + 1) * 4;
        if (score < bestScore) {
          bestScore = score;
          bestId = node.id;
        }
      }

      return bestId;
    };

    const emitHover = (nextId: number | null) => {
      if (lastHoveredRef.current === nextId) return;
      lastHoveredRef.current = nextId;
      dom.style.cursor = nextId != null ? "pointer" : "auto";
      onHoverNode(nextId);
    };

    const onDomPointerDown = (e: PointerEvent) => {
      if (e.target !== dom) return;
      downPos.current = { x: e.clientX, y: e.clientY, pointerType: e.pointerType };
    };

    const onDomPointerMove = (e: PointerEvent) => {
      if (e.target !== dom || e.pointerType !== "mouse") return;
      // Avoid hover flicker while dragging to orbit
      if (e.buttons !== 0) return;
      const hitId = pickNearestNode(e.clientX, e.clientY, false);
      emitHover(hitId);
    };

    const onDomPointerUp = (e: PointerEvent) => {
      const start = downPos.current;
      downPos.current = null;
      if (!start || e.target !== dom) return;
      const dragDist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (dragDist > 10) return;
      // Let direct mesh/totem/lantern R3F onClick win if it already fired
      if (performance.now() - lastMeshClickTs.current < 80) return;
      const hitId = pickNearestNode(e.clientX, e.clientY, start.pointerType === "touch");
      if (hitId != null) {
        onSelectNode(hitId);
      }
    };

    const onDomPointerCancel = () => {
      downPos.current = null;
    };

    const onDomPointerLeave = () => {
      downPos.current = null;
      emitHover(null);
    };

    dom.addEventListener("pointerdown", onDomPointerDown);
    dom.addEventListener("pointermove", onDomPointerMove);
    dom.addEventListener("pointerup", onDomPointerUp);
    dom.addEventListener("pointercancel", onDomPointerCancel);
    dom.addEventListener("pointerleave", onDomPointerLeave);

    return () => {
      dom.removeEventListener("pointerdown", onDomPointerDown);
      dom.removeEventListener("pointermove", onDomPointerMove);
      dom.removeEventListener("pointerup", onDomPointerUp);
      dom.removeEventListener("pointercancel", onDomPointerCancel);
      dom.removeEventListener("pointerleave", onDomPointerLeave);
      dom.style.cursor = "auto";
    };
  }, [gl, camera, size.width, size.height, count, data.nodes, currentPos, pickVec, motifChapterSets, onHoverNode, onSelectNode]);

  // Keep local hover ref in sync when parent clears hover (e.g. Escape / dismiss / mode switch)
  useEffect(() => {
    if (hoveredId == null) {
      lastHoveredRef.current = null;
    }
  }, [hoveredId]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    downPos.current = { x: e.clientX, y: e.clientY, pointerType: e.pointerType };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    lastMeshClickTs.current = performance.now();
    if (downPos.current) {
      const dist = Math.hypot(e.clientX - downPos.current.x, e.clientY - downPos.current.y);
      if (dist > 10) return; // Ignore orbit drag releases
    }
    if (e.instanceId == null) return;
    const node = data.nodes[e.instanceId];
    if (node) onSelectNode(node.id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType !== "mouse" || e.buttons !== 0) return;
    e.stopPropagation();
    if (e.instanceId == null) return;
    const node = data.nodes[e.instanceId];
    if (!node || lastHoveredRef.current === node.id) return;
    lastHoveredRef.current = node.id;
    gl.domElement.style.cursor = "pointer";
    onHoverNode(node.id);
  };

  const handlePointerOut = () => {
    if (lastHoveredRef.current == null) return;
    lastHoveredRef.current = null;
    gl.domElement.style.cursor = "auto";
    onHoverNode(null);
  };

  const selectedAccent =
    selectedId != null
      ? palette.paal[data.nodes[idToIndex.get(selectedId) ?? 0].paalKey]
      : "#fbbf24";

  return (
    <group>
      <lineSegments
        ref={lineRef}
        geometry={lineGeometry}
        material={lineMaterial}
        frustumCulled={false}
      />
      <lineSegments
        ref={focusArcRef}
        geometry={focusArcGeometry}
        material={focusArcMaterial}
        frustumCulled={false}
      />
      <lineSegments
        ref={trailLineRef}
        geometry={trailGeometry}
        material={trailMaterial}
        frustumCulled={false}
      />
      <instancedMesh
        ref={haloRef}
        args={[haloGeometry, haloMaterial, count]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={coreRef}
        args={[coreGeometry, coreMaterial, count]}
        frustumCulled={false}
      />
      {/* Tight invisible raycast targets with fixed boundingSphere */}
      <instancedMesh
        ref={hitRef}
        args={[hitGeometry, hitMaterial, count]}
        frustumCulled={false}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      />
      {/* Sleek ultra-slim double orbital beacon around the selected interactive node */}
      <group ref={beaconGroupRef} visible={false}>
        <mesh ref={beaconRingARef} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.48, 1.53, 64]} />
          <meshBasicMaterial
            color={selectedAccent}
            transparent
            opacity={0.82}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={beaconRingBRef} rotation={[Math.PI / 3, Math.PI / 5, 0]}>
          <ringGeometry args={[1.78, 1.82, 64]} />
          <meshBasicMaterial
            color={palette.isLight ? "#0f172a" : "#e2e8f0"}
            transparent
            opacity={0.34}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
