"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { AthikaramNode, ThemeId } from "@/types/universe";
import { THEMES } from "@/lib/themes";

interface LanternOrbitProps {
  node: AthikaramNode | null;
  active: boolean;
  selectedKural: number | null;
  livePositionsRef: React.MutableRefObject<Float32Array>;
  nodeIndex: number;
  theme: ThemeId;
  reducedMotion: boolean;
  labelRefs: React.MutableRefObject<Array<HTMLButtonElement | null>>;
  onSelectKural: (kuralNumber: number) => void;
}

const LANTERN_COUNT = 10;
const ORBIT_RADIUS = 3.85;

export default function LanternOrbit({
  node,
  active,
  selectedKural,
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
  const orbitAngle = useRef(0);
  const visibility = useRef(0);
  const projVec = useMemo(() => new THREE.Vector3(), []);
  const worldVec = useMemo(() => new THREE.Vector3(), []);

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

  const lanternGeo = useMemo(() => new THREE.OctahedronGeometry(0.32, 1), []);
  const glowGeo = useMemo(() => new THREE.SphereGeometry(0.62, 12, 12), []);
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

  useEffect(() => {
    if (node) {
      spokeMat.color.set(palette.paal[node.paalKey]);
      glowMat.uniforms.uColor.value.set(palette.paal[node.paalKey]);
    }
    glowMat.blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    glowMat.uniforms.uOpacity.value = palette.isLight ? 0.25 : 0.65;
    glowMat.needsUpdate = true;
  }, [node, palette, spokeMat, glowMat]);

  useEffect(() => {
    return () => {
      spokeGeo.dispose();
      spokeMat.dispose();
      lanternGeo.dispose();
      glowGeo.dispose();
      glowMat.dispose();
    };
  }, [spokeGeo, spokeMat, lanternGeo, glowGeo, glowMat]);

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

    if (!reducedMotion) {
      orbitAngle.current += delta * 0.13;
    }

    const r = ORBIT_RADIUS * (0.25 + 0.75 * visibility.current);
    spokeMat.opacity = (palette.isLight ? 0.42 : 0.32) * visibility.current;

    for (let i = 0; i < LANTERN_COUNT; i++) {
      const kNum = node.kuralStart + i;
      const isSelected = selectedKural === kNum;
      const angle = orbitAngle.current + (i / LANTERN_COUNT) * Math.PI * 2;
      // Gentle figure-eight vertical undulation so the 10 lanterns feel alive
      const lx = Math.cos(angle) * r;
      const ly = Math.sin(angle * 2) * 0.48 * visibility.current;
      const lz = Math.sin(angle) * r;

      const mesh = meshRefs.current[i];
      if (mesh) {
        mesh.position.set(lx, ly, lz);
        if (!reducedMotion) {
          mesh.rotation.y += delta * (isSelected ? 1.8 : 0.75);
        }
        const targetS = (isSelected ? 1.55 : 1.0) * visibility.current;
        mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, targetS, alpha));
      }

      // Tether spoke from central node (0,0,0) to lantern (lx, ly, lz)
      spokePositions[i * 6] = 0;
      spokePositions[i * 6 + 1] = 0;
      spokePositions[i * 6 + 2] = 0;
      spokePositions[i * 6 + 3] = lx;
      spokePositions[i * 6 + 4] = ly;
      spokePositions[i * 6 + 5] = lz;

      // Update projected 2D clickable lantern badge directly on DOM (zero React re-renders)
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
    </group>
  );
}
