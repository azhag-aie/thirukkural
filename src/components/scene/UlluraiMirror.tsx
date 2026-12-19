"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { MotifId, ThemeId, UlluraiMotif, ViewMode } from "@/types/universe";
import { THEMES } from "@/lib/themes";

interface UlluraiMirrorProps {
  motifs: UlluraiMotif[];
  activeMotif: MotifId | null;
  mode: ViewMode;
  theme: ThemeId;
  reducedMotion: boolean;
  onSelectMotif: (id: MotifId | null) => void;
}

const WATER_VERT = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 p = position;
    float wave = sin(p.x * 0.35 + uTime * 0.9) * 0.12 + cos(p.y * 0.42 + uTime * 0.7) * 0.1;
    p.z += wave;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAG = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFresnel;

  void main() {
    vec2 centered = vUv - 0.5;
    float dist = length(centered) * 2.0;
    float edgeFade = smoothstep(1.0, 0.25, dist);
    float ripple = sin(dist * 24.0 - uTime * 1.6) * 0.5 + 0.5;
    float crossRipple = sin((vWorldPos.x + vWorldPos.z) * 0.55 + uTime * 0.85) * 0.5 + 0.5;
    vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 0.9, dist));
    col = mix(col, uFresnel, ripple * 0.18 + crossRipple * 0.12);
    float alpha = (0.28 + ripple * 0.1) * edgeFade * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

const PARTICLE_COUNT = 220;

export default function UlluraiMirror({
  motifs,
  activeMotif,
  mode,
  theme,
  reducedMotion,
  onSelectMotif,
}: UlluraiMirrorProps) {
  const palette = THEMES[theme];
  const groupRef = useRef<THREE.Group>(null);
  const totemRefs = useRef<Array<THREE.Mesh | null>>([]);
  const visibility = useRef(0);

  const waterMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uShallow: { value: new THREE.Color(palette.waterShallow) },
          uDeep: { value: new THREE.Color(palette.waterDeep) },
          uFresnel: { value: new THREE.Color(palette.waterFresnel) },
        },
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    waterMat.uniforms.uShallow.value.set(palette.waterShallow);
    waterMat.uniforms.uDeep.value.set(palette.waterDeep);
    waterMat.uniforms.uFresnel.value.set(palette.waterFresnel);
  }, [palette, waterMat]);

  // Pooled motif particle effect system (rain droplets, petals, healing sparks, etc.)
  const { pGeo, pVelocities } = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3);
    const vel = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 18;
      pos[i * 3 + 1] = Math.random() * 14 - 4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
      vel[i * 3] = (Math.random() - 0.5) * 0.6;
      vel[i * 3 + 1] = -3.2 - Math.random() * 3.0;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { pGeo: geo, pVelocities: vel };
  }, []);

  const pMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color("#38bdf8") },
          uOpacity: { value: 0 },
          uSize: { value: 4.5 },
        },
        vertexShader: `
          uniform float uSize;
          void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = uSize * (160.0 / -mvPos.z);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            if (d > 0.5) discard;
            float a = pow(1.0 - d * 2.0, 2.0) * uOpacity;
            gl_FragColor = vec4(uColor, a);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    const active = motifs.find((m) => m.id === activeMotif);
    if (active) {
      pMat.uniforms.uColor.value.set(active.color);
    }
    pMat.blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    pMat.needsUpdate = true;
  }, [activeMotif, motifs, palette.isLight, pMat]);

  useEffect(() => {
    return () => {
      waterMat.dispose();
      pGeo.dispose();
      pMat.dispose();
    };
  }, [waterMat, pGeo, pMat]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const goal = mode === "ullurai" ? 1 : 0;
    const alpha = reducedMotion ? 1 : 1 - Math.exp(-delta * (mode === "ullurai" ? 6.0 : 9.5));
    visibility.current = THREE.MathUtils.lerp(visibility.current, goal, alpha);

    if (!groupRef.current) return;
    groupRef.current.visible = visibility.current > 0.02;
    if (!groupRef.current.visible) return;

    const t = state.clock.elapsedTime;
    waterMat.uniforms.uTime.value = reducedMotion ? 0 : t;
    waterMat.uniforms.uOpacity.value = visibility.current;

    motifs.forEach((m, idx) => {
      const mesh = totemRefs.current[idx];
      if (!mesh) return;
      const isSelected = activeMotif === m.id;
      if (!reducedMotion) {
        mesh.rotation.y += delta * (isSelected ? 1.1 : 0.42);
        mesh.position.y = m.pos[1] + Math.sin(t * 1.4 + idx * 1.2) * 0.45;
      }
      const targetScale = isSelected ? 1.42 : activeMotif ? 0.78 : 1.05;
      mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, targetScale, alpha));
    });

    // Update motif particles when a totem is selected
    const active = motifs.find((m) => m.id === activeMotif);
    const targetParticleOpacity = active ? (palette.isLight ? 0.65 : 0.9) * visibility.current : 0;
    pMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(pMat.uniforms.uOpacity.value, targetParticleOpacity, alpha);

    if (active && !reducedMotion && pMat.uniforms.uOpacity.value > 0.02) {
      const posAttr = pGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const isRain = active.id === "rain";
      const isRising = active.id === "medicine" || active.id === "farming";
      const isOcean = active.id === "ocean";

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const i3 = i * 3;
        if (isRain) {
          arr[i3 + 1] += pVelocities[i3 + 1] * delta * 2.2;
          if (arr[i3 + 1] < -2.5) {
            arr[i3] = active.pos[0] + (Math.random() - 0.5) * 10;
            arr[i3 + 1] = active.pos[1] + Math.random() * 4;
            arr[i3 + 2] = active.pos[2] + (Math.random() - 0.5) * 10;
          }
        } else if (isRising) {
          arr[i3 + 1] += Math.abs(pVelocities[i3 + 1]) * delta * 0.62;
          arr[i3] += Math.sin(t + i) * delta * 0.45;
          if (arr[i3 + 1] > active.pos[1] + 2.5) {
            arr[i3] = active.pos[0] + (Math.random() - 0.5) * 12;
            arr[i3 + 1] = -7.5 + Math.random() * 5;
            arr[i3 + 2] = active.pos[2] + (Math.random() - 0.5) * 12;
          }
        } else if (isOcean) {
          const angle = t * 0.7 + i * 0.19;
          const rad = 1.5 + ((i % 24) / 24) * 9.5;
          arr[i3] = active.pos[0] * 0.7 + Math.cos(angle) * rad;
          arr[i3 + 1] = 0.25 + Math.sin(angle * 2.0) * 0.55;
          arr[i3 + 2] = active.pos[2] * 0.7 + Math.sin(angle) * rad;
        } else {
          // Lotus drifting petals
          arr[i3] += Math.sin(t * 0.8 + i) * delta * 0.65;
          arr[i3 + 1] -= delta * 1.1;
          arr[i3 + 2] += Math.cos(t * 0.7 + i) * delta * 0.65;
          if (arr[i3 + 1] < -1.0) {
            arr[i3] = active.pos[0] + (Math.random() - 0.5) * 12;
            arr[i3 + 1] = active.pos[1] + 1.5 + Math.random() * 2;
            arr[i3 + 2] = active.pos[2] + (Math.random() - 0.5) * 12;
          }
        }
      }
      posAttr.needsUpdate = true;
    }
  });

  const handleTotemClick = (id: MotifId, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectMotif(activeMotif === id ? null : id);
  };

  return (
    <group ref={groupRef} visible={false}>
      {/* Horizontal animated water mirror plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={waterMat}>
        <planeGeometry args={[56, 46, 42, 34]} />
      </mesh>

      {/* 5 Floating Nature Motif Totems */}
      {motifs.map((m, idx) => (
        <group key={m.id}>
          <mesh
            ref={(el) => {
              totemRefs.current[idx] = el;
            }}
            position={m.pos}
            onClick={(e) => handleTotemClick(m.id, e)}
            onPointerOver={() => {
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "auto";
            }}
          >
            {m.id === "rain" && <octahedronGeometry args={[1.15, 0]} />}
            {m.id === "ocean" && <torusGeometry args={[1.05, 0.34, 14, 32]} />}
            {m.id === "lotus" && <icosahedronGeometry args={[1.15, 1]} />}
            {m.id === "farming" && <dodecahedronGeometry args={[1.1, 0]} />}
            {m.id === "medicine" && <capsuleGeometry args={[0.62, 0.9, 8, 16]} />}
            <meshStandardMaterial
              color={m.color}
              emissive={m.color}
              emissiveIntensity={activeMotif === m.id ? 1.35 : 0.72}
              roughness={0.22}
              metalness={0.18}
              transparent
              opacity={activeMotif && activeMotif !== m.id ? 0.45 : 0.94}
            />
          </mesh>
          {/* Mirror echo ring on water surface directly under each totem */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[m.pos[0], 0.08, m.pos[2]]}>
            <ringGeometry args={[1.1, 1.55, 32]} />
            <meshBasicMaterial
              color={m.color}
              transparent
              opacity={activeMotif === m.id ? 0.72 : 0.25}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* Pooled particle burst system */}
      <points geometry={pGeo} material={pMat} frustumCulled={false} />
    </group>
  );
}
