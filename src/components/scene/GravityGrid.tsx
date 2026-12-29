"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GravityWell, ThemeId, ViewMode, VirtueId } from "@/types/universe";
import { THEMES } from "@/lib/themes";
import { wellElevation } from "@/lib/gravity";

interface GravityGridProps {
  wells: GravityWell[];
  virtueWeights: Record<VirtueId, number>;
  mode: ViewMode;
  theme: ThemeId;
  reducedMotion: boolean;
}

export default function GravityGrid({
  wells,
  virtueWeights,
  mode,
  theme,
  reducedMotion,
}: GravityGridProps) {
  const palette = THEMES[theme];
  const groupRef = useRef<THREE.Group>(null);
  const gridMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringRefs = useRef<Array<THREE.Mesh | null>>([]);
  const shockRefs = useRef<Array<THREE.Mesh | null>>([]);
  const shockAges = useRef<number[]>([99, 99, 99, 99]);
  const prevWeights = useRef<Record<VirtueId, number>>({ ...virtueWeights });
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

  // Recalculate target well elevations & trigger radial shockwave when crossing 0.5
  useEffect(() => {
    wells.forEach((w, idx) => {
      const prev = prevWeights.current[w.id] ?? 1;
      const next = virtueWeights[w.id] ?? 1;
      if ((prev >= 0.5 && next < 0.5) || (prev < 0.5 && next >= 0.5)) {
        shockAges.current[idx] = 0;
      }
      prevWeights.current[w.id] = next;
    });

    const count = baseXZ.length / 2;
    for (let i = 0; i < count; i++) {
      targetY[i] = wellElevation(baseXZ[i * 2], baseXZ[i * 2 + 1], wells, virtueWeights);
    }
  }, [wells, virtueWeights, baseXZ, targetY]);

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

    // Smoothly warp plane vertices toward current continuous well depths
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
      const weight = virtueWeights[w.id] ?? 1;
      const ring = ringRefs.current[idx];
      if (ring) {
        const weakened = weight < 0.1;
        const pulse = !reducedMotion && !weakened ? 1 + Math.sin(t * 2.1 + idx) * 0.06 * weight : 1;
        ring.scale.setScalar(pulse * (0.72 + weight * 0.34));
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = (0.14 + weight * 0.66) * visibility.current;
        ring.position.y = THREE.MathUtils.lerp(
          ring.position.y,
          -w.depth * 0.75 * weight + 0.15,
          alpha
        );
      }

      const shock = shockRefs.current[idx];
      if (shock) {
        const age = shockAges.current[idx];
        if (!reducedMotion && age < 1.1) {
          shockAges.current[idx] = age + delta;
          const p = Math.min(1, age / 1.1);
          shock.visible = true;
          shock.scale.setScalar(1 + p * 5.2);
          shock.position.y = -w.depth * 0.55 * weight + 0.25;
          const smat = shock.material as THREE.MeshBasicMaterial;
          smat.opacity = (1 - p) * 0.65 * visibility.current;
        } else {
          shock.visible = false;
        }
      }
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
      {wells.map((w, idx) => {
        const weight = virtueWeights[w.id] ?? 1;
        return (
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
            <mesh
              ref={(el) => {
                shockRefs.current[idx] = el;
              }}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, -w.depth * 0.55 + 0.25, 0]}
              visible={false}
            >
              <ringGeometry args={[1.8, 2.05, 48]} />
              <meshBasicMaterial
                color={w.color}
                transparent
                opacity={0}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -w.depth * 0.92 * weight, 0]}>
              <circleGeometry args={[0.95, 32]} />
              <meshBasicMaterial
                color={w.color}
                transparent
                opacity={0.05 + weight * 0.24}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
