"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PaalKey, ThemeId, Vec3, ViewMode } from "@/types/universe";
import { THEMES } from "@/lib/themes";

interface UniverseBackdropProps {
  centers: Record<PaalKey, Vec3>;
  mode: ViewMode;
  theme: ThemeId;
  reducedMotion: boolean;
}

// Lightweight seeded PRNG for consistent procedural starfields
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SOFT_POINT_VERT = `
  attribute float aSize;
  varying vec3 vColor;
  void main() {
    vColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (210.0 / -mvPos.z);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SOFT_POINT_FRAG = `
  uniform float uOpacity;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = pow(1.0 - d * 2.0, 2.2) * uOpacity;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export default function UniverseBackdrop({
  centers,
  mode,
  theme,
  reducedMotion,
}: UniverseBackdropProps) {
  const palette = THEMES[theme];
  const groupRef = useRef<THREE.Group>(null);
  const dustRef = useRef<THREE.Group>(null);

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
  const starCount = isMobile ? 900 : 2100;
  const dustPerGalaxy = isMobile ? 220 : 480;

  // Deep-space starfield
  const { starGeo, starMat } = useMemo(() => {
    const rng = seeded(424242);
    const pos = new Float32Array(starCount * 3);
    const col = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const baseColor = new THREE.Color(palette.starColor);

    for (let i = 0; i < starCount; i++) {
      const r = 42 + rng() * 88;
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = 0.72 + rng() * 0.28;
      col[i * 3] = baseColor.r * tint;
      col[i * 3 + 1] = baseColor.g * tint;
      col[i * 3 + 2] = baseColor.b * tint;
      sizes[i] = 0.65 + rng() * 1.9;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: palette.starOpacity } },
      vertexShader: SOFT_POINT_VERT,
      fragmentShader: SOFT_POINT_FRAG,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
    });

    return { starGeo: geo, starMat: mat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [starCount]);

  // Update star tint/opacity on theme change without rebuilding geometry
  useEffect(() => {
    const colAttr = starGeo.getAttribute("color") as THREE.BufferAttribute;
    const base = new THREE.Color(palette.starColor);
    const rng = seeded(909);
    for (let i = 0; i < starCount; i++) {
      const tint = 0.72 + rng() * 0.28;
      colAttr.setXYZ(i, base.r * tint, base.g * tint, base.b * tint);
    }
    colAttr.needsUpdate = true;
    starMat.uniforms.uOpacity.value = palette.starOpacity;
  }, [palette, starGeo, starMat, starCount]);

  // Spiral galaxy dust clouds (3 Paal)
  const dustClouds = useMemo(() => {
    const defs: Array<{ key: PaalKey; arms: number; radius: number; twist: number; spread: number; binary?: boolean }> = [
      { key: "aram", arms: 3, radius: 13.5, twist: Math.PI * 2.6, spread: 2.8 },
      { key: "porul", arms: 4, radius: 17.5, twist: Math.PI * 3.2, spread: 3.4 },
      { key: "inbam", arms: 2, radius: 10.5, twist: Math.PI * 2.0, spread: 3.2, binary: true },
    ];
    return defs.map((def, idx) => {
      const rng = seeded(700 + idx * 97);
      const pos = new Float32Array(dustPerGalaxy * 3);
      const col = new Float32Array(dustPerGalaxy * 3);
      const sizes = new Float32Array(dustPerGalaxy);
      const c = new THREE.Color(palette.paal[def.key]);

      for (let i = 0; i < dustPerGalaxy; i++) {
        if (def.binary) {
          const lobe = i % 2 === 0 ? -4.4 : 4.4;
          const r = Math.pow(rng(), 0.7) * 6.5;
          const a = rng() * Math.PI * 2;
          pos[i * 3] = lobe + Math.cos(a) * r;
          pos[i * 3 + 1] = (rng() - 0.5) * def.spread + (i % 2 === 0 ? -0.9 : 0.9);
          pos[i * 3 + 2] = Math.sin(a) * r * 0.85;
        } else {
          const frac = rng();
          const r = 1.0 + Math.pow(frac, 0.75) * def.radius;
          const arm = i % def.arms;
          const a = (arm / def.arms) * Math.PI * 2 + frac * def.twist + (rng() - 0.5) * 0.65;
          pos[i * 3] = Math.cos(a) * r;
          pos[i * 3 + 1] = (rng() - 0.5) * def.spread * (1 - frac * 0.4);
          pos[i * 3 + 2] = Math.sin(a) * r;
        }
        const bright = 0.65 + rng() * 0.35;
        col[i * 3] = c.r * bright;
        col[i * 3 + 1] = c.g * bright;
        col[i * 3 + 2] = c.b * bright;
        sizes[i] = 1.2 + rng() * 2.6;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

      const mat = new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: palette.isLight ? 0.25 : 0.44 } },
        vertexShader: SOFT_POINT_VERT,
        fragmentShader: SOFT_POINT_FRAG,
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        blending: palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
      });

      return { key: def.key, center: centers[def.key], geo, mat };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centers, dustPerGalaxy]);

  useEffect(() => {
    for (const cloud of dustClouds) {
      const base = new THREE.Color(palette.paal[cloud.key]);
      const colAttr = cloud.geo.getAttribute("color") as THREE.BufferAttribute;
      const rng = seeded(cloud.key.length * 331);
      for (let i = 0; i < dustPerGalaxy; i++) {
        const b = 0.65 + rng() * 0.35;
        colAttr.setXYZ(i, base.r * b, base.g * b, base.b * b);
      }
      colAttr.needsUpdate = true;
      cloud.mat.blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
      cloud.mat.needsUpdate = true;
    }
  }, [palette, dustClouds, dustPerGalaxy]);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      starMat.dispose();
      dustClouds.forEach((c) => {
        c.geo.dispose();
        c.mat.dispose();
      });
    };
  }, [starGeo, starMat, dustClouds]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const targetOpacity = mode === "universe" ? (palette.isLight ? 0.24 : 0.46) : 0.0;
    for (const cloud of dustClouds) {
      cloud.mat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
        cloud.mat.uniforms.uOpacity.value,
        targetOpacity,
        reducedMotion ? 1 : 1 - Math.exp(-delta * 4)
      );
    }
    if (!reducedMotion) {
      if (groupRef.current) {
        groupRef.current.rotation.y += delta * 0.008;
      }
      if (dustRef.current && mode === "universe") {
        dustRef.current.children.forEach((child, idx) => {
          child.rotation.y += delta * (idx === 1 ? -0.025 : 0.032);
        });
      }
    }
  });

  return (
    <group>
      <group ref={groupRef}>
        <points geometry={starGeo} material={starMat} frustumCulled={false} />
      </group>
      <group ref={dustRef}>
        {dustClouds.map((cloud) => (
          <points
            key={cloud.key}
            position={cloud.center}
            rotation={[cloud.key === "aram" ? 0.42 : cloud.key === "porul" ? -0.35 : 0.08, 0, cloud.key === "aram" ? -0.22 : 0.16]}
            geometry={cloud.geo}
            material={cloud.mat}
            frustumCulled={false}
          />
        ))}
      </group>
    </group>
  );
}
