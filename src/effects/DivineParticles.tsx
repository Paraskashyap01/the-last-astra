import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { createSeededRandom } from '../utils/webgl';
import { getGlowParticleTexture } from '../utils/textures';

interface DivineParticlesProps {
  particleMultiplier: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}

/**
 * Organic unpredictable particles around DIVYADHANU (replaces repetitive orbital dots):
 * - Varied-size golden sparks escaping from the engraved bow limb channels
 * - Fine golden dust particles drawn inward toward the central crystal heartstone
 */
export function DivineParticles({ particleMultiplier, awakeningRef }: DivineParticlesProps) {
  const glowTex = useMemo(() => getGlowParticleTexture(), []);
  const sparkCount = Math.max(24, Math.round(52 * particleMultiplier));
  const dustPullCount = Math.max(28, Math.round(64 * particleMultiplier));

  const sparkRef = useRef<THREE.Points>(null);
  const pullRef = useRef<THREE.Points>(null);
  const sparkMatRef = useRef<THREE.PointsMaterial>(null);
  const pullMatRef = useRef<THREE.PointsMaterial>(null);

  const { sparkGeo, sparkMeta } = useMemo(() => {
    const rng = createSeededRandom(7301);
    const positions = new Float32Array(sparkCount * 3);
    const sizes = new Float32Array(sparkCount);
    const meta = Array.from({ length: sparkCount }, () => ({
      limbY: (rng() - 0.5) * 1.68,
      sideX: (rng() - 0.35) * 0.28,
      driftX: (rng() - 0.5) * 0.9,
      driftY: 0.18 + rng() * 0.65,
      driftZ: (rng() - 0.5) * 0.9,
      phase: rng(),
      speed: 0.16 + rng() * 0.32,
      wobble: rng() * Math.PI * 2,
    }));
    for (let i = 0; i < sparkCount; i++) sizes[i] = 0.025 + rng() * 0.055;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    return { sparkGeo: g, sparkMeta: meta };
  }, [sparkCount]);

  const { pullGeo, pullMeta } = useMemo(() => {
    const rng = createSeededRandom(9137);
    const positions = new Float32Array(dustPullCount * 3);
    const meta = Array.from({ length: dustPullCount }, () => {
      const theta = rng() * Math.PI * 2;
      const phi = (rng() - 0.5) * Math.PI * 0.85;
      const radius = 0.75 + rng() * 1.85;
      return {
        dirX: Math.cos(theta) * Math.cos(phi),
        dirY: Math.sin(phi),
        dirZ: Math.sin(theta) * Math.cos(phi),
        radius,
        phase: rng(),
        speed: 0.14 + rng() * 0.26,
        swirl: (rng() - 0.5) * 1.2,
      };
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { pullGeo: g, pullMeta: meta };
  }, [dustPullCount]);

  useEffect(() => {
    return () => {
      sparkGeo.dispose();
      pullGeo.dispose();
    };
  }, [sparkGeo, pullGeo]);

  const timeRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;

    const pull = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.particleInwardPull, 0, 1) : 0;
    const surge = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.limbEnergy, 0, 1) : 0;
    const rise = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.bowRise, 0, 1) : 0;
    const detached = Boolean(awakeningRef?.current.bowDetached);

    if (sparkMatRef.current) sparkMatRef.current.opacity = detached ? 0.16 : 0.74;
    if (pullMatRef.current) pullMatRef.current.opacity = detached ? 0.08 : 0.52;

    const [px, , pz] = SCENE_LAYOUT.pedestalPos;
    const bowY = SCENE_LAYOUT.bowBaseY + rise * 0.2;

    if (sparkRef.current) {
      const attr = sparkRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        const m = sparkMeta[i];
        const life = (t * m.speed * (1 + surge * 1.6) + m.phase) % 1;
        const x = px + m.sideX + m.driftX * life + Math.sin(t * 2.2 + m.wobble) * 0.08;
        const y = bowY + m.limbY + m.driftY * life;
        const z = pz + m.driftZ * life + Math.cos(t * 1.9 + m.wobble) * 0.08;
        attr.setXYZ(i, x, y, z);
      }
      attr.needsUpdate = true;
    }

    if (pullRef.current) {
      const attr = pullRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const spdMult = 1 + pull * 2.4;
      for (let i = 0; i < dustPullCount; i++) {
        const m = pullMeta[i];
        const life = (t * m.speed * spdMult + m.phase) % 1;
        // At idle drifts lazily; during awakening strongly drawn into the central crystal
        const r = THREE.MathUtils.lerp(m.radius, m.radius * (1 - life * 0.88), 0.32 + pull * 0.68);
        const swirlAng = life * m.swirl * (0.4 + pull * 0.9);
        const cs = Math.cos(swirlAng);
        const sn = Math.sin(swirlAng);
        const dx = m.dirX * cs - m.dirZ * sn;
        const dz = m.dirX * sn + m.dirZ * cs;
        attr.setXYZ(
          i,
          px - 0.05 + dx * r,
          bowY + 0.02 + m.dirY * r * (0.85 - pull * 0.35),
          pz + dz * r,
        );
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group name="divine_particles">
      <points ref={sparkRef} geometry={sparkGeo} frustumCulled={false}>
        <pointsMaterial
          ref={sparkMatRef}
          map={glowTex}
          size={0.072}
          color="#ffda82"
          transparent
          opacity={0.74}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>
      <points ref={pullRef} geometry={pullGeo} frustumCulled={false}>
        <pointsMaterial
          ref={pullMatRef}
          map={glowTex}
          size={0.052}
          color="#f5c66c"
          transparent
          opacity={0.52}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>
    </group>
  );
}
