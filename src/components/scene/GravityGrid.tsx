"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GravityWell, ThemeId, ViewMode, VirtueId } from "@/types/universe";
import { THEMES } from "@/lib/themes";

interface GravityGridProps {
  wells: GravityWell[];
  disabledVirtues: Set<VirtueId>;
  mode: ViewMode;
  theme: ThemeId;
  reducedMotion: boolean;
}

export default function GravityGrid({
  wells,
  disabledVirtues,
  mode,
  theme,
  reducedMotion,
}: GravityGridProps) {
  const palette = THEMES[theme];
  const groupRef = useRef<THREE.Group>(null);
  const gridMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringRefs = useRef<Array<THREE.Mesh | null>>([]);
  const visibility = useRef(0);

  // Subdivided wireframe grid plane in XZ
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(48, 48, 36, 36);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const baseXZ = useMemo(() => {
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const arr = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      arr[i * 2] = pos.getX(i);
      arr[i * 2 + 1] = pos.getZ(i);
    }
    return arr;
  }, [geometry]);

  const targetY = useMemo(() => new Float32Array(baseXZ.length / 2), [baseXZ]);

  // Recalculate target well elevations whenever a virtue toggle changes
  useEffect(() => {
    const count = baseXZ.length / 2;
    for (let i = 0; i < count; i++) {
      const x = baseXZ[i * 2];
      const z = baseXZ[i * 2 + 1];
      let y = 0;
      for (const w of wells) {
        if (disabledVirtues.has(w.id)) continue;
        const dx = x - w.pos[0];
        const dz = z - w.pos[2];
        const d2 = dx * dx + dz * dz;
        const sigma2 = (w.radius * 0.62) ** 2;
        y -= w.depth * Math.exp(-d2 / (2 * sigma2));
      }
      targetY[i] = y;
    }
  }, [wells, disabledVirtues, baseXZ, targetY]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const goal = mode === "gravity" ? 1 : 0;
    const alpha = reducedMotion ? 1 : 1 - Math.exp(-delta * 4.5);
    visibility.current = THREE.MathUtils.lerp(visibility.current, goal, alpha);

    if (!groupRef.current) return;
    groupRef.current.visible = visibility.current > 0.015;
    if (!groupRef.current.visible) return;

    if (gridMatRef.current) {
      gridMatRef.current.opacity = palette.gridOpacity * visibility.current;
    }

    // Smoothly warp plane vertices toward current active wells
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      const cy = pos.getY(i);
      const ny = THREE.MathUtils.lerp(cy, targetY[i], alpha);
      if (Math.abs(ny - cy) > 0.002) {
        pos.setY(i, ny);
        changed = true;
      }
    }
    if (changed) pos.needsUpdate = true;

    const t = state.clock.elapsedTime;
    wells.forEach((w, idx) => {
      const ring = ringRefs.current[idx];
      if (!ring) return;
      const disabled = disabledVirtues.has(w.id);
      const pulse = !reducedMotion && !disabled ? 1 + Math.sin(t * 2.1 + idx) * 0.08 : 1;
      ring.scale.setScalar(pulse * (disabled ? 0.85 : 1));
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (disabled ? 0.16 : 0.78) * visibility.current;
      ring.position.y = THREE.MathUtils.lerp(ring.position.y, disabled ? -0.1 : -w.depth * 0.75 + 0.15, alpha);
    });
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh geometry={geometry}>
        <meshBasicMaterial
          ref={gridMatRef}
          color={palette.gridColor}
          wireframe
          transparent
          opacity={palette.gridOpacity}
          depthWrite={false}
        />
      </mesh>
      {wells.map((w, idx) => (
        <group key={w.id} position={[w.pos[0], 0, w.pos[2]]}>
          <mesh
            ref={(el) => {
              ringRefs.current[idx] = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -w.depth * 0.75 + 0.15, 0]}
          >
            <ringGeometry args={[1.45, 2.05, 48]} />
            <meshBasicMaterial
              color={w.color}
              transparent
              opacity={0.78}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -w.depth * 0.92, 0]}>
            <circleGeometry args={[0.95, 32]} />
            <meshBasicMaterial
              color={w.color}
              transparent
              opacity={disabledVirtues.has(w.id) ? 0.06 : 0.28}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
