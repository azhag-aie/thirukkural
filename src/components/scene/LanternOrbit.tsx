"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { AthikaramNode, ThemeId } from "@/types/universe";
import { THEMES } from "@/lib/themes";
import type { SeerBeat } from "@/lib/speech";

interface LanternOrbitProps {
  node: AthikaramNode | null;
  active: boolean;
  selectedKural: number | null;
  intraLinks?: Array<[number, number, number]>;
  kuralWeights?: number[];
  activeSeer?: SeerBeat | null;
  activeSeerCounts?: [number, number] | null;
  reciting?: boolean;
  livePositionsRef: React.MutableRefObject<Float32Array>;
  nodeIndex: number;
  theme: ThemeId;
  reducedMotion: boolean;
  labelRefs: React.MutableRefObject<Array<HTMLButtonElement | null>>;
  onSelectKural: (kuralNumber: number) => void;
}

const LANTERN_COUNT = 10;
const ORBIT_RADIUS = 3.85;
const MAX_CHORDS = 12;

export default function LanternOrbit({
  node,
  active,
  selectedKural,
  intraLinks,
  kuralWeights,
  activeSeer,
  activeSeerCounts,
  reciting,
  livePositionsRef,
  nodeIndex,
  theme,
  reducedMotion,
  labelRefs,
  onSelectKural,
}: LanternOrbitProps) {
  const { camera, size } = useThree();
  const palette = THEMES[theme];
  const groupRef = useRef<THREE.Group>(null);
  const meshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const spokeRef = useRef<THREE.LineSegments>(null);
  const chordRef = useRef<THREE.LineSegments>(null);
  const cadenceGroupRef = useRef<THREE.Group>(null);
  const upperBeatRefs = useRef<Array<THREE.Mesh | null>>([]);
  const lowerBeatRefs = useRef<Array<THREE.Mesh | null>>([]);
  const orbitAngle = useRef(0);
  const desiredOrbitAngle = useRef<number | null>(null);
  const visibility = useRef(0);
  const projVec = useMemo(() => new THREE.Vector3(), []);
  const worldVec = useMemo(() => new THREE.Vector3(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  const brightColor = useMemo(() => new THREE.Color("#fbbf24"), []);

  const spokePositions = useMemo(() => new Float32Array(LANTERN_COUNT * 2 * 3), []);
  const spokeGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(spokePositions, 3));
    return geo;
  }, [spokePositions]);

  const spokeMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: "#fbbf24",
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    []
  );

  // Internal 10x10 intra-chapter similarity chord lines connecting related Kurals
  const chordPositions = useMemo(() => new Float32Array(MAX_CHORDS * 2 * 3), []);
  const chordColors = useMemo(() => new Float32Array(MAX_CHORDS * 2 * 3), []);
  const chordGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(chordPositions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(chordColors, 3));
    geo.setDrawRange(0, 0);
    return geo;
  }, [chordPositions, chordColors]);

  const chordMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    []
  );

  const lanternGeo = useMemo(() => new THREE.OctahedronGeometry(0.32, 1), []);
  const glowGeo = useMemo(() => new THREE.SphereGeometry(0.62, 12, 12), []);
  const beatGeo = useMemo(() => new THREE.SphereGeometry(0.11, 10, 10), []);
  const glowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color("#fbbf24") },
          uOpacity: { value: 0.58 },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
            float glow = pow(rim, 2.7) * uOpacity;
            if (glow < 0.01) discard;
            gl_FragColor = vec4(uColor, glow);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  // Rotate active lantern toward the front (+Z) so mobile 375px portrait always sees selected Kural
  useEffect(() => {
    if (!active || !node || selectedKural == null) {
      desiredOrbitAngle.current = null;
      return;
    }
    const idx = selectedKural - node.kuralStart;
    if (idx < 0 || idx >= LANTERN_COUNT) return;
    desiredOrbitAngle.current = Math.PI / 2 - (idx / LANTERN_COUNT) * Math.PI * 2;
  }, [active, node, selectedKural]);

  useEffect(() => {
    if (node) {
      spokeMat.color.set(palette.paal[node.paalKey]);
      glowMat.uniforms.uColor.value.set(palette.paal[node.paalKey]);
    }
    brightColor.set(palette.isLight ? "#b45309" : "#fbbf24");
    glowMat.blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    glowMat.uniforms.uOpacity.value = palette.isLight ? 0.25 : 0.65;
    glowMat.needsUpdate = true;
  }, [node, palette, spokeMat, glowMat, brightColor]);

  useEffect(() => {
    return () => {
      spokeGeo.dispose();
      spokeMat.dispose();
      chordGeo.dispose();
      chordMat.dispose();
      lanternGeo.dispose();
      glowGeo.dispose();
      beatGeo.dispose();
      glowMat.dispose();
    };
  }, [spokeGeo, spokeMat, chordGeo, chordMat, lanternGeo, glowGeo, beatGeo, glowMat]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const goal = active && node ? 1 : 0;
    const alpha = reducedMotion ? 1 : 1 - Math.exp(-delta * 6.5);
    visibility.current = THREE.MathUtils.lerp(visibility.current, goal, alpha);

    const group = groupRef.current;
    if (!group) return;

    const show = visibility.current > 0.02 && node != null && nodeIndex >= 0;
    group.visible = show;

    if (!show) {
      for (let i = 0; i < LANTERN_COUNT; i++) {
        const el = labelRefs.current[i];
        if (el) el.style.opacity = "0";
      }
      return;
    }

    // Anchor orbit ring live on top of the selected Athikaram node
    const posArr = livePositionsRef.current;
    const cx = posArr[nodeIndex * 3];
    const cy = posArr[nodeIndex * 3 + 1];
    const cz = posArr[nodeIndex * 3 + 2];
    group.position.set(cx, cy, cz);

    if (desiredOrbitAngle.current != null && (reciting || selectedKural != null)) {
      // Shortest angular path lerp toward front-center
      const diff = Math.atan2(
        Math.sin(desiredOrbitAngle.current - orbitAngle.current),
        Math.cos(desiredOrbitAngle.current - orbitAngle.current)
      );
      if (Math.abs(diff) > 0.015) {
        orbitAngle.current += diff * (reducedMotion ? 1 : 1 - Math.exp(-delta * 4.5));
      } else if (!reciting && !reducedMotion) {
        desiredOrbitAngle.current = null;
      }
    } else if (!reducedMotion) {
      orbitAngle.current += delta * 0.13;
    }

    const r = ORBIT_RADIUS * (0.25 + 0.75 * visibility.current);
    spokeMat.opacity = (palette.isLight ? 0.36 : 0.24) * visibility.current;
    chordMat.opacity = (palette.isLight ? 0.56 : 0.44) * visibility.current;

    const lxArr: number[] = [];
    const lyArr: number[] = [];
    const lzArr: number[] = [];
    let selectedLanternPos: [number, number, number] | null = null;

    for (let i = 0; i < LANTERN_COUNT; i++) {
      const kNum = node.kuralStart + i;
      const isSelected = selectedKural === kNum;
      const angle = orbitAngle.current + (i / LANTERN_COUNT) * Math.PI * 2;
      const lx = Math.cos(angle) * r;
      const ly = Math.sin(angle * 2) * 0.48 * visibility.current;
      const lz = Math.sin(angle) * r;
      lxArr[i] = lx;
      lyArr[i] = ly;
      lzArr[i] = lz;
      if (isSelected) selectedLanternPos = [lx, ly, lz];

      const baseWeight = kuralWeights?.[i] ?? 1;
      const mesh = meshRefs.current[i];
      if (mesh) {
        mesh.position.set(lx, ly, lz);
        if (!reducedMotion) {
          mesh.rotation.y += delta * (isSelected ? 1.8 : 0.75);
        }
        const targetS = (isSelected ? 1.55 : baseWeight) * visibility.current;
        mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, targetS, alpha));
      }

      spokePositions[i * 6] = 0;
      spokePositions[i * 6 + 1] = 0;
      spokePositions[i * 6 + 2] = 0;
      spokePositions[i * 6 + 3] = lx;
      spokePositions[i * 6 + 4] = ly;
      spokePositions[i * 6 + 5] = lz;

      const labelEl = labelRefs.current[i];
      if (labelEl) {
        worldVec.set(cx + lx, cy + ly + (isSelected ? 0.78 : 0.62), cz + lz);
        projVec.copy(worldVec).project(camera);
        const behind = projVec.z > 1 || projVec.z < -1;
        const sx = (projVec.x * 0.5 + 0.5) * size.width;
        const sy = (-projVec.y * 0.5 + 0.5) * size.height;
        if (behind || visibility.current < 0.35 || sx < 10 || sx > size.width - 10 || sy < 10 || sy > size.height - 10) {
          labelEl.style.opacity = "0";
          labelEl.style.pointerEvents = "none";
        } else {
          labelEl.style.opacity = String(Math.min(1, visibility.current));
          labelEl.style.pointerEvents = "auto";
          labelEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
        }
      }
    }

    (spokeGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    if (spokeRef.current) spokeRef.current.visible = visibility.current > 0.05;

    // Update internal 10x10 intra-chapter chord lines connecting related Kurals
    const links = intraLinks ?? [];
    const selectedIdx = selectedKural != null ? selectedKural - node.kuralStart : -1;
    tempColor.set(palette.paal[node.paalKey]);
    let cPtr = 0;
    for (let k = 0; k < links.length && cPtr < MAX_CHORDS * 2; k++) {
      const [i, j] = links[k];
      if (i < 0 || i >= LANTERN_COUNT || j < 0 || j >= LANTERN_COUNT) continue;
      chordPositions[cPtr * 3] = lxArr[i];
      chordPositions[cPtr * 3 + 1] = lyArr[i];
      chordPositions[cPtr * 3 + 2] = lzArr[i];
      chordPositions[(cPtr + 1) * 3] = lxArr[j];
      chordPositions[(cPtr + 1) * 3 + 1] = lyArr[j];
      chordPositions[(cPtr + 1) * 3 + 2] = lzArr[j];

      const touchesSelected = selectedIdx === i || selectedIdx === j;
      const col = touchesSelected ? brightColor : tempColor;
      const mult = touchesSelected ? 1.0 : 0.42;
      chordColors[cPtr * 3] = col.r * mult;
      chordColors[cPtr * 3 + 1] = col.g * mult;
      chordColors[cPtr * 3 + 2] = col.b * mult;
      chordColors[(cPtr + 1) * 3] = col.r * mult;
      chordColors[(cPtr + 1) * 3 + 1] = col.g * mult;
      chordColors[(cPtr + 1) * 3 + 2] = col.b * mult;
      cPtr += 2;
    }
    chordGeo.setDrawRange(0, cPtr);
    (chordGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (chordGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    if (chordRef.current) chordRef.current.visible = cPtr > 0 && visibility.current > 0.1;

    // Position 4+3 (or 5+3 sandhi) Venpa cadence beat halo around the selected lantern
    if (cadenceGroupRef.current) {
      if (selectedLanternPos && (reciting || activeSeerCounts?.[0] === 5)) {
        cadenceGroupRef.current.visible = true;
        cadenceGroupRef.current.position.set(
          selectedLanternPos[0],
          selectedLanternPos[1] - 0.15,
          selectedLanternPos[2]
        );
        const upperCount = Math.min(5, activeSeerCounts?.[0] ?? 4);
        const lowerCount = Math.min(3, activeSeerCounts?.[1] ?? 3);

        for (let u = 0; u < 5; u++) {
          const bm = upperBeatRefs.current[u];
          if (!bm) continue;
          bm.visible = u < upperCount;
          if (!bm.visible) continue;
          const span = upperCount === 5 ? 2.0 : 1.6;
          const x = ((u / Math.max(1, upperCount - 1)) - 0.5) * span;
          bm.position.set(x, 1.05, 0);
          const isLit = activeSeer?.line === 0 && activeSeer.index === u;
          bm.scale.setScalar(isLit ? 1.8 : 0.85);
          const mat = bm.material as THREE.MeshBasicMaterial;
          mat.opacity = isLit ? 1.0 : u === 4 ? 0.72 : 0.35;
        }
        for (let l = 0; l < 3; l++) {
          const bm = lowerBeatRefs.current[l];
          if (!bm) continue;
          bm.visible = l < lowerCount;
          const x = ((l / Math.max(1, lowerCount - 1)) - 0.5) * 1.25;
          bm.position.set(x, -0.82, 0);
          const isLit = activeSeer?.line === 1 && activeSeer.index === l;
          bm.scale.setScalar(isLit ? 1.8 : 0.85);
          const mat = bm.material as THREE.MeshBasicMaterial;
          mat.opacity = isLit ? 1.0 : 0.35;
        }
      } else {
        cadenceGroupRef.current.visible = false;
      }
    }
  });

  const accent = node ? palette.paal[node.paalKey] : "#fbbf24";

  const handleLanternClick = (kNum: number, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectKural(kNum);
  };

  return (
    <group ref={groupRef} visible={false}>
      {/* Faint golden orbit halo guide ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[ORBIT_RADIUS - 0.015, ORBIT_RADIUS + 0.015, 72]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={palette.isLight ? 0.28 : 0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Radial spoke lines linking central chapter to all 10 Kurals */}
      <lineSegments ref={spokeRef} geometry={spokeGeo} material={spokeMat} frustumCulled={false} />

      {/* Internal 10x10 intra-chapter similarity chord lines */}
      <lineSegments ref={chordRef} geometry={chordGeo} material={chordMat} frustumCulled={false} />

      {/* 10 orbiting Kural lantern orbs */}
      {Array.from({ length: LANTERN_COUNT }, (_, i) => {
        const kNum = node ? node.kuralStart + i : i + 1;
        const isSelected = selectedKural === kNum;
        return (
          <mesh
            key={i}
            ref={(el) => {
              meshRefs.current[i] = el;
            }}
            geometry={lanternGeo}
            onClick={(e) => handleLanternClick(kNum, e)}
            onPointerOver={() => {
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "auto";
            }}
          >
            <meshStandardMaterial
              color={isSelected ? "#ffffff" : accent}
              emissive={accent}
              emissiveIntensity={isSelected ? 1.85 : palette.isLight ? 0.3 : 0.95}
              roughness={0.18}
              metalness={0.25}
            />
            <mesh geometry={glowGeo} material={glowMat} scale={isSelected ? 1.55 : 1.25} />
          </mesh>
        );
      })}

      {/* Venpa 4+3 (and 5+3 sandhi) cadence beat halo */}
      <group ref={cadenceGroupRef} visible={false}>
        {Array.from({ length: 5 }, (_, u) => (
          <mesh
            key={`u-${u}`}
            ref={(el) => {
              upperBeatRefs.current[u] = el;
            }}
            geometry={beatGeo}
          >
            <meshBasicMaterial
              color={u === 4 ? "#fbbf24" : accent}
              transparent
              opacity={0.4}
              depthWrite={false}
            />
          </mesh>
        ))}
        {Array.from({ length: 3 }, (_, l) => (
          <mesh
            key={`l-${l}`}
            ref={(el) => {
              lowerBeatRefs.current[l] = el;
            }}
            geometry={beatGeo}
          >
            <meshBasicMaterial
              color={accent}
              transparent
              opacity={0.4}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
