import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getGlowParticleTexture } from '../utils/textures';

interface EnergyConnectionProps {
  /** Ref containing live world-space endpoints & intensity [0..1] updated by WeaponAcquisition */
  connectionRef: React.MutableRefObject<{
    active: boolean;
    intensity: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
  }>;
}

const FILAMENT_COUNT = 5;
const SEGMENTS = 24;
const PARTICLE_COUNT = 36;

/**
 * Dynamic spline-based flowing golden energy filaments bridging DIVYADHANU's crystal
 * and Veer's extended right hand during Shot 5 — The Connection.
 * Updates vertices in-place with zero per-frame geometry allocation.
 */
export function EnergyConnection({ connectionRef }: EnergyConnectionProps) {
  const groupRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const glowTex = useMemo(() => getGlowParticleTexture(), []);
  const timeRef = useRef(0);

  const filaments = useMemo(() => {
    return Array.from({ length: FILAMENT_COUNT }, (_, i) => {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array((SEGMENTS + 1) * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? '#ffd87a' : '#fff0be',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      return {
        line,
        geo,
        mat,
        phase: (i / FILAMENT_COUNT) * Math.PI * 2,
        amp: 0.08 + (i % 3) * 0.055,
        freq: 2.2 + i * 0.45,
      };
    });
  }, []);

  const { pGeo, pMeta } = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const meta = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      offset: i / PARTICLE_COUNT,
      speed: 0.75 + (i % 5) * 0.18,
      filamentIdx: i % FILAMENT_COUNT,
      spread: 0.04 + (i % 4) * 0.025,
    }));
    return { pGeo: g, pMeta: meta };
  }, []);

  useEffect(() => {
    return () => {
      filaments.forEach((f) => {
        f.geo.dispose();
        f.mat.dispose();
      });
      pGeo.dispose();
    };
  }, [filaments, pGeo]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;

    const conn = connectionRef.current;
    const grp = groupRef.current;
    if (!grp) return;

    if (!conn.active || conn.intensity <= 0.01) {
      grp.visible = false;
      if (lightRef.current) lightRef.current.intensity = 0;
      return;
    }

    grp.visible = true;
    const intensity = THREE.MathUtils.clamp(conn.intensity, 0, 1);
    const sx = conn.startPos.x;
    const sy = conn.startPos.y;
    const sz = conn.startPos.z;
    const ex = conn.endPos.x;
    const ey = conn.endPos.y;
    const ez = conn.endPos.z;

    for (let fi = 0; fi < filaments.length; fi++) {
      const f = filaments[fi];
      f.mat.opacity = Math.min(1, intensity * (0.62 + 0.3 * Math.sin(t * 6.0 + f.phase)));
      const attr = f.geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= SEGMENTS; i++) {
        const u = i / SEGMENTS;
        const env = Math.sin(u * Math.PI);
        const wave1 = Math.sin(u * 8.0 - t * f.freq + f.phase) * f.amp * env;
        const wave2 = Math.cos(u * 6.5 - t * (f.freq * 0.85) + f.phase * 1.4) * f.amp * 0.75 * env;
        const arcLift = Math.sin(u * Math.PI) * (0.12 + fi * 0.025);
        attr.setXYZ(
          i,
          THREE.MathUtils.lerp(sx, ex, u) + wave1,
          THREE.MathUtils.lerp(sy, ey, u) + arcLift + wave2 * 0.5,
          THREE.MathUtils.lerp(sz, ez, u) + wave2,
        );
      }
      attr.needsUpdate = true;
    }

    if (particlesRef.current) {
      const attr = particlesRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const m = pMeta[i];
        const f = filaments[m.filamentIdx];
        const u = (t * m.speed + m.offset) % 1;
        const env = Math.sin(u * Math.PI);
        const w1 = Math.sin(u * 8.0 - t * f.freq + f.phase) * (f.amp + m.spread) * env;
        const w2 = Math.cos(u * 6.5 - t * f.freq * 0.85 + f.phase * 1.4) * (f.amp * 0.75 + m.spread) * env;
        attr.setXYZ(
          i,
          THREE.MathUtils.lerp(sx, ex, u) + w1,
          THREE.MathUtils.lerp(sy, ey, u) + Math.sin(u * Math.PI) * 0.14 + w2 * 0.45,
          THREE.MathUtils.lerp(sz, ez, u) + w2,
        );
      }
      attr.needsUpdate = true;
    }

    if (lightRef.current) {
      lightRef.current.position.set(
        THREE.MathUtils.lerp(sx, ex, 0.55),
        THREE.MathUtils.lerp(sy, ey, 0.55) + 0.1,
        THREE.MathUtils.lerp(sz, ez, 0.55),
      );
      lightRef.current.intensity = intensity * 6.5;
    }
  });

  return (
    <group ref={groupRef} visible={false} name="energy_connection_filaments">
      {filaments.map((f, i) => (
        <primitive key={i} object={f.line} />
      ))}
      <points ref={particlesRef} geometry={pGeo} frustumCulled={false}>
        <pointsMaterial
          map={glowTex}
          size={0.075}
          color="#ffe399"
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
      <pointLight ref={lightRef} color="#ffcf6e" intensity={0} distance={4.8} decay={2} />
    </group>
  );
}
