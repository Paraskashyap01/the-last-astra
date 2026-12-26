import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createCrystalCoreMaterial, createCrystalOuterMaterial } from '../shaders/crystalShader';
import { WeaponMaterialSet } from './WeaponMaterials';
import { createSeededRandom } from '../utils/webgl';
import { getGlowParticleTexture } from '../utils/textures';
import { AwakeningState } from '../config/astraConfig';

/** Builds a crisp double-terminated faceted diamond-lotus amber crystal (NOT a sphere!) */
function buildFacetedCrystalGeo(radius: number, halfHeight: number, sides = 8): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];

  const addTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(0.5, 1, 0, 0, 1, 0);
  };

  const top = new THREE.Vector3(0, halfHeight, 0);
  const bot = new THREE.Vector3(0, -halfHeight, 0);
  const upperRing: THREE.Vector3[] = [];
  const lowerRing: THREE.Vector3[] = [];

  for (let i = 0; i < sides; i++) {
    const a1 = (i / sides) * Math.PI * 2;
    const a2 = a1 + Math.PI / sides;
    upperRing.push(new THREE.Vector3(Math.cos(a1) * radius, halfHeight * 0.34, Math.sin(a1) * radius));
    lowerRing.push(
      new THREE.Vector3(Math.cos(a2) * radius * 0.94, -halfHeight * 0.32, Math.sin(a2) * radius * 0.94),
    );
  }

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    // Upper crown facets
    addTri(top, upperRing[next], upperRing[i]);
    // Staggered girdle facets (rich jewel reflections)
    addTri(upperRing[i], upperRing[next], lowerRing[i]);
    addTri(upperRing[next], lowerRing[next], lowerRing[i]);
    // Lower pavilion facets
    addTri(bot, lowerRing[i], lowerRing[next]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals(); // flat faceted normals!
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

interface DivineCrystalProps {
  materials: WeaponMaterialSet;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
  disableEffects?: boolean;
}

/**
 * Floating faceted amber divine heartstone nested cleanly inside DIVYADHANU's
 * lotus-petal aperture housing. Includes an internal glowing core, tiny trapped
 * floating particles, two counter-rotating engraved mechanical rings, and local illumination.
 */
export function DivineCrystal({
  materials,
  awakeningRef,
  disableEffects = false,
}: DivineCrystalProps) {
  const crystalGroupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const innerPointsRef = useRef<THREE.Points>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const outerMat = useMemo(() => createCrystalOuterMaterial(), []);
  const coreMat = useMemo(() => createCrystalCoreMaterial(), []);
  const glowTex = useMemo(() => getGlowParticleTexture(), []);

  const outerGeo = useMemo(() => buildFacetedCrystalGeo(0.044, 0.072, 8), []);
  const innerGeo = useMemo(() => buildFacetedCrystalGeo(0.022, 0.038, 6), []);
  const ring1Geo = useMemo(() => new THREE.TorusGeometry(0.076, 0.0042, 8, 32), []);
  const ring2Geo = useMemo(() => new THREE.TorusGeometry(0.092, 0.0036, 8, 36), []);
  const beadGeo = useMemo(() => new THREE.OctahedronGeometry(0.006, 0), []);

  // Tiny glowing flecks drifting gently inside the crystal volume
  const speckCount = 14;
  const { speckGeo, speckMeta } = useMemo(() => {
    const rng = createSeededRandom(4421);
    const pos = new Float32Array(speckCount * 3);
    const meta = Array.from({ length: speckCount }, () => ({
      a: rng() * Math.PI * 2,
      r: 0.008 + rng() * 0.022,
      y: (rng() - 0.5) * 0.068,
      spd: 0.7 + rng() * 1.1,
      phase: rng() * Math.PI * 2,
    }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { speckGeo: geo, speckMeta: meta };
  }, []);

  useEffect(() => {
    return () => {
      outerMat.dispose();
      coreMat.dispose();
      outerGeo.dispose();
      innerGeo.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
      beadGeo.dispose();
      speckGeo.dispose();
    };
  }, [outerMat, coreMat, outerGeo, innerGeo, ring1Geo, ring2Geo, beadGeo, speckGeo]);

  const timeRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    const surge = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.crystalGlow, 0, 1) : 0;

    outerMat.uniforms.uTime.value = t;
    outerMat.uniforms.uSurge.value = surge;
    coreMat.uniforms.uTime.value = t;
    coreMat.uniforms.uSurge.value = surge;

    if (crystalGroupRef.current) {
      // Gently spins faster as the awakening cinematic charges up
      crystalGroupRef.current.rotation.y += dt * (0.45 + surge * 3.8);
      crystalGroupRef.current.position.y = Math.sin(t * 1.7) * 0.0055;
      crystalGroupRef.current.scale.setScalar(1 + surge * 0.14);
    }

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * (0.38 + surge * 1.9);
      ring1Ref.current.rotation.x = 0.42 + Math.sin(t * 0.7) * 0.08;
    }

    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * (0.28 + surge * 1.45);
      ring2Ref.current.rotation.y = -0.35 + Math.cos(t * 0.55) * 0.1;
    }

    if (innerPointsRef.current && !disableEffects) {
      const attr = innerPointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < speckCount; i++) {
        const m = speckMeta[i];
        const a = m.a + t * m.spd * (1 + surge * 2.2);
        const y = m.y + Math.sin(t * 1.5 + m.phase) * 0.008;
        attr.setXYZ(i, Math.cos(a) * m.r, y, Math.sin(a) * m.r);
      }
      attr.needsUpdate = true;
    }

    if (lightRef.current) {
      lightRef.current.intensity = disableEffects
        ? 0
        : 2.4 + Math.sin(t * 2.2) * 0.35 + surge * 7.2;
    }
  });

  return (
    <group name="divyadhanu_crystal_core" position={[-0.072, 0.02, 0]}>
      {/* Floating faceted amber diamond gemstone */}
      <group ref={crystalGroupRef}>
        <mesh geometry={outerGeo} material={outerMat} />
        {!disableEffects && <mesh geometry={innerGeo} material={coreMat} />}
        {!disableEffects && (
          <points ref={innerPointsRef} geometry={speckGeo} frustumCulled={false}>
            <pointsMaterial
              map={glowTex}
              size={0.016}
              color="#fff3cc"
              transparent
              opacity={0.9}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              sizeAttenuation
            />
          </points>
        )}
      </group>

      {/* Inner thin ornamental mechanical gold ring */}
      <group ref={ring1Ref}>
        <mesh geometry={ring1Geo} material={materials.weatheredGold} />
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2;
          return (
            <mesh
              key={i}
              geometry={beadGeo}
              material={materials.microAmberGem}
              position={[Math.cos(a) * 0.076, Math.sin(a) * 0.076, 0]}
            />
          );
        })}
      </group>

      {/* Outer counter-rotating bronze & gold ring */}
      <group ref={ring2Ref}>
        <mesh geometry={ring2Geo} material={materials.bronzeTrim} />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh
              key={i}
              geometry={beadGeo}
              material={materials.weatheredGold}
              position={[Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0]}
              scale={0.8}
            />
          );
        })}
      </group>

      {/* Subtle warm golden glow illuminating surrounding lotus petals and bronze */}
      <pointLight
        ref={lightRef}
        position={[0, 0, 0.04]}
        color="#ffbd52"
        intensity={2.4}
        distance={2.2}
        decay={2}
      />
    </group>
  );
}
