import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOWER_NOCK_LOCAL, UPPER_NOCK_LOCAL } from './BowLimbs';
import { createEnergyStringMaterial } from '../shaders/divineEnergyShader';
import { getGlowParticleTexture } from '../utils/textures';
import { AwakeningState } from '../config/astraConfig';

interface EnergyStringProps {
  /** Prepared draw factor (0 = taut rest string, 1 = fully drawn backward for future gameplay) */
  drawAmount?: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
  disableEffects?: boolean;
}

/**
 * Supernatural taut golden-white bowstring anchored precisely at DIVYADHANU's
 * upper and lower siyah nock coordinates. Built centered around local x = 0 inside
 * a group positioned at UPPER_NOCK_LOCAL.x so both the core filament and crossed
 * energy sheath remain perfectly coincident at every angle and draw amount.
 */
export function EnergyString({
  drawAmount = 0,
  awakeningRef,
  disableEffects = false,
}: EnergyStringProps) {
  const stringMat = useMemo(() => createEnergyStringMaterial(), []);
  const glowTex = useMemo(() => getGlowParticleTexture(), []);
  const sparkRef = useRef<THREE.Points>(null);

  const segments = 24;
  const { coreGeo, haloGeo, sparkGeo, sparkPhases } = useMemo(() => {
    const buildCenteredRibbon = (halfWidth: number) => {
      const positions = new Float32Array((segments + 1) * 2 * 3);
      const uvs = new Float32Array((segments + 1) * 2 * 2);
      const indices: number[] = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const y = THREE.MathUtils.lerp(LOWER_NOCK_LOCAL.y, UPPER_NOCK_LOCAL.y, t);
        const idx = i * 2;
        positions[idx * 3] = -halfWidth;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = 0;
        positions[(idx + 1) * 3] = halfWidth;
        positions[(idx + 1) * 3 + 1] = y;
        positions[(idx + 1) * 3 + 2] = 0;
        uvs[idx * 2] = 0;
        uvs[idx * 2 + 1] = t;
        uvs[(idx + 1) * 2] = 1;
        uvs[(idx + 1) * 2 + 1] = t;
        if (i < segments) {
          indices.push(idx, idx + 1, idx + 2);
          indices.push(idx + 1, idx + 3, idx + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return g;
    };

    const sparkCount = 10;
    const sPos = new Float32Array(sparkCount * 3);
    const sPhases = Array.from({ length: sparkCount }, (_, i) => ({
      offset: i / sparkCount,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 0.28 + (i % 3) * 0.08,
    }));
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));

    return {
      coreGeo: buildCenteredRibbon(0.0042),
      haloGeo: buildCenteredRibbon(0.0125),
      sparkGeo: sGeo,
      sparkPhases: sPhases,
    };
  }, []);

  const lastDrawRef = useRef(-1);
  const timeRef = useRef(0);

  useEffect(() => {
    return () => {
      coreGeo.dispose();
      haloGeo.dispose();
      sparkGeo.dispose();
      stringMat.dispose();
    };
  }, [coreGeo, haloGeo, sparkGeo, stringMat]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;

    const aw = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.stringIntensity, 0, 1) : 0;
    stringMat.uniforms.uTime.value = t;
    stringMat.uniforms.uAwakening.value = aw;
    stringMat.uniforms.uIntensity.value = disableEffects ? 0 : 0.85 + aw * 1.4;

    const clampedDraw = THREE.MathUtils.clamp(drawAmount, 0, 1);
    if (Math.abs(clampedDraw - lastDrawRef.current) > 0.001) {
      lastDrawRef.current = clampedDraw;
      const pullX = clampedDraw * 0.52;
      const updateRibbon = (geo: THREE.BufferGeometry, halfW: number) => {
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i <= segments; i++) {
          const u = i / segments;
          const y = THREE.MathUtils.lerp(LOWER_NOCK_LOCAL.y, UPPER_NOCK_LOCAL.y, u);
          const tent = 1 - Math.abs(u * 2 - 1);
          const x = pullX * tent;
          pos.setXYZ(i * 2, x - halfW, y, 0);
          pos.setXYZ(i * 2 + 1, x + halfW, y, 0);
        }
        pos.needsUpdate = true;
        geo.computeBoundingSphere();
      };
      updateRibbon(coreGeo, 0.0042);
      updateRibbon(haloGeo, 0.0125);
    }

    if (sparkRef.current && !disableEffects) {
      const attr = sparkRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const pullX = clampedDraw * 0.52;
      for (let i = 0; i < sparkPhases.length; i++) {
        const sp = sparkPhases[i];
        const raw = (sp.offset + t * sp.speed * sp.dir) % 1;
        const u = raw < 0 ? raw + 1 : raw;
        const y = THREE.MathUtils.lerp(LOWER_NOCK_LOCAL.y, UPPER_NOCK_LOCAL.y, u);
        const tent = 1 - Math.abs(u * 2 - 1);
        const x = pullX * tent + Math.sin(t * 14 + i) * 0.005;
        attr.setXYZ(i, x, y, Math.cos(t * 11 + i) * 0.004);
      }
      attr.needsUpdate = true;
    }
  });

  if (disableEffects) return null;

  return (
    <group name="divyadhanu_energy_string" position={[UPPER_NOCK_LOCAL.x, 0, 0]}>
      {/* Razor-thin bright golden-white core filament */}
      <mesh geometry={coreGeo} material={stringMat} />
      {/* Coincident crossed energy trail sheath readable from front, side, and 3/4 angles */}
      <mesh geometry={haloGeo} material={stringMat} />
      <mesh geometry={haloGeo} material={stringMat} rotation={[0, Math.PI / 2, 0]} />
      {/* Tiny traveling spark glints along the taut filament */}
      <points ref={sparkRef} geometry={sparkGeo} frustumCulled={false}>
        <pointsMaterial
          map={glowTex}
          size={0.036}
          color="#fff1c4"
          transparent
          opacity={0.78}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>
    </group>
  );
}
