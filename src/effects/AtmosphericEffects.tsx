import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { createSeededRandom } from '../utils/webgl';
import { getGlowParticleTexture } from '../utils/textures';
import { createGroundFogMaterial } from '../shaders/fogShader';
import { createGodRayMaterial } from '../shaders/godRayShader';

interface AtmosphericEffectsProps {
  particleMultiplier: number;
  fogLayers: number;
  leafCount: number;
  energySurge: number;
}

/**
 * Combined real-time atmospheric effects:
 * - Floating golden dust motes
 * - Rising fire embers from torches
 * - Orbiting magical particles around the divine bow
 * - Wind-blown fallen temple leaves
 * - Drifting ground fog layers
 * - Golden-hour god rays fanning from the mountain pass
 */
export function AtmosphericEffects({
  particleMultiplier,
  fogLayers,
  leafCount,
  energySurge,
}: AtmosphericEffectsProps) {
  const glowSprite = useMemo(() => getGlowParticleTexture(), []);

  const dustCount = Math.max(40, Math.round(160 * particleMultiplier));
  const emberCount = Math.max(24, Math.round(70 * particleMultiplier));

  // Dust motes drifting across the golden temple air
  const dustRef = useRef<THREE.Points>(null);
  const { dustGeo, dustSeeds } = useMemo(() => {
    const rng = createSeededRandom(1103);
    const positions = new Float32Array(dustCount * 3);
    const seeds = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      positions[i * 3] = (rng() - 0.5) * 16;
      positions[i * 3 + 1] = 0.2 + rng() * 6.5;
      positions[i * 3 + 2] = -6.5 + rng() * 13;
      seeds[i * 3] = rng() * Math.PI * 2;
      seeds[i * 3 + 1] = 0.15 + rng() * 0.35;
      seeds[i * 3 + 2] = positions[i * 3 + 1];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { dustGeo: geo, dustSeeds: seeds };
  }, [dustCount]);

  // Rising glowing torch embers
  const emberRef = useRef<THREE.Points>(null);
  const { emberGeo, emberMeta } = useMemo(() => {
    const rng = createSeededRandom(2347);
    const [px, , pz] = SCENE_LAYOUT.pedestalPos;
    const sources: Array<[number, number, number]> = [
      [px - 2.35, 2.25, pz - 0.55],
      [px + 2.45, 2.25, pz - 0.35],
      [-1.4, 2.15, -5.1],
      [2.35, 2.15, -5.1],
    ];
    const positions = new Float32Array(emberCount * 3);
    const meta: Array<{ src: [number, number, number]; phase: number; speed: number; drift: number }> = [];
    for (let i = 0; i < emberCount; i++) {
      const src = sources[i % sources.length];
      positions[i * 3] = src[0];
      positions[i * 3 + 1] = src[1];
      positions[i * 3 + 2] = src[2];
      meta.push({
        src,
        phase: rng(),
        speed: 0.22 + rng() * 0.38,
        drift: (rng() - 0.5) * 1.4,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { emberGeo: geo, emberMeta: meta };
  }, [emberCount]);

  // (Legacy orbital bow particles replaced by organic DivineParticles & EnergyTrails)

  // Wind-blown fallen leaves drifting lazily across the terrace
  const leavesRef = useRef<THREE.InstancedMesh>(null);
  const leafGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.07);
    shape.quadraticCurveTo(0.055, 0, 0, 0.08);
    shape.quadraticCurveTo(-0.055, 0, 0, -0.07);
    return new THREE.ShapeGeometry(shape);
  }, []);
  const leafMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#8f5528',
        roughness: 0.85,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const leafMeta = useMemo(() => {
    const rng = createSeededRandom(6143);
    return Array.from({ length: leafCount }, () => ({
      x: (rng() - 0.5) * 16,
      y: rng() * 5.2,
      z: -6 + rng() * 12,
      speedX: 0.65 + rng() * 0.85,
      speedY: -0.25 - rng() * 0.22,
      phase: rng() * Math.PI * 2,
      scale: 0.65 + rng() * 0.85,
      tint: rng(),
    }));
  }, [leafCount]);

  useEffect(() => {
    const mesh = leavesRef.current;
    if (!mesh) return;
    const col = new THREE.Color();
    for (let i = 0; i < leafMeta.length; i++) {
      const t = leafMeta[i].tint;
      col.setRGB(0.48 + t * 0.32, 0.25 + t * 0.2, 0.1 + t * 0.08);
      mesh.setColorAt(i, col);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [leafMeta]);

  // Ground fog layers & god rays
  const fogMats = useMemo(
    () =>
      Array.from({ length: fogLayers }, (_, i) =>
        createGroundFogMaterial(i % 2 === 0 ? '#2b2f45' : '#3d333c', 0.22 - i * 0.025),
      ),
    [fogLayers],
  );
  const godRayMat = useMemo(() => createGodRayMaterial(), []);

  // Pre-allocated dummy for leaf & droplet matrix updates (zero GC in loop)
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const surgeSmooth = useRef(0);
  const timeRef = useRef(0);

  // Subtle post-rain water droplets falling from temple archway/lintel edges
  const dropletCount = 26;
  const dropletsRef = useRef<THREE.InstancedMesh>(null);
  const dropletGeo = useMemo(() => new THREE.CylinderGeometry(0.008, 0.015, 0.24, 5), []);
  const dropletMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#a8bed8',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    [],
  );
  const dropletMeta = useMemo(() => {
    const rng = createSeededRandom(9413);
    const sources: Array<[number, number, number]> = [
      [-4.95, 6.02, 2.3],
      [-4.6, 6.02, 1.15],
      [-5.1, 6.02, 0.05],
      [-2.15, 6.32, -5.68],
      [-0.85, 6.32, -5.68],
      [2.85, 6.32, -5.68],
      [3.5, 6.32, -5.78],
      [4.55, 6.02, 0.85],
    ];
    return Array.from({ length: dropletCount }, (_, i) => {
      const s = sources[i % sources.length];
      return {
        x: s[0] + (rng() - 0.5) * 0.45,
        topY: s[1],
        z: s[2] + (rng() - 0.5) * 0.35,
        phase: rng(),
        speed: 0.55 + rng() * 0.32,
      };
    });
  }, []);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    timeRef.current += dt;
    const t = timeRef.current;
    surgeSmooth.current = THREE.MathUtils.lerp(surgeSmooth.current, energySurge, 1 - Math.exp(-2.6 * dt));
    const s = surgeSmooth.current;

    // 1. Dust motes
    if (dustRef.current) {
      const attr = dustRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const phase = dustSeeds[i * 3];
        const spd = dustSeeds[i * 3 + 1];
        const baseY = dustSeeds[i * 3 + 2];
        attr.setX(i, attr.getX(i) + dt * 0.14);
        if (attr.getX(i) > 8.5) attr.setX(i, -8.5);
        attr.setY(i, baseY + Math.sin(t * spd * 2.0 + phase) * 0.35);
      }
      attr.needsUpdate = true;
    }

    // 2. Torch embers rising with subtle curl
    if (emberRef.current) {
      const attr = emberRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const m = emberMeta[i];
        const life = (t * m.speed + m.phase) % 1;
        const rise = life * 3.8;
        const x = m.src[0] + Math.sin(life * 8.0 + m.phase * 12) * 0.22 + life * m.drift * 0.65;
        const y = m.src[1] + rise;
        const z = m.src[2] + Math.cos(life * 6.5 + m.phase * 9) * 0.18;
        attr.setXYZ(i, x, y, z);
      }
      attr.needsUpdate = true;
    }

    // 3. Wind-blown leaves
    if (leavesRef.current) {
      for (let i = 0; i < leafMeta.length; i++) {
        const l = leafMeta[i];
        l.x += l.speedX * dt;
        l.y += l.speedY * dt + Math.sin(t * 2.0 + l.phase) * 0.008;
        if (l.x > 8.5) l.x = -8.5;
        if (l.y < 0.06) {
          l.y = 4.6 + (l.tint * 1.4);
          l.x = -7.5 + (i % 5) * 1.8;
        }
        dummy.position.set(l.x, l.y, l.z + Math.sin(t * 1.1 + l.phase) * 0.4);
        dummy.rotation.set(t * 1.4 + l.phase, t * 2.0 + l.phase, t * 1.2);
        dummy.scale.setScalar(l.scale);
        dummy.updateMatrix();
        leavesRef.current.setMatrixAt(i, dummy.matrix);
      }
      leavesRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. Drifting ground fog & restrained volumetric god rays
    fogMats.forEach((m, i) => {
      m.uniforms.uTime.value = t * (0.85 + i * 0.15);
    });
    godRayMat.uniforms.uTime.value = t;
    godRayMat.uniforms.uIntensity.value = 0.07 + s * 0.07;

    // 6. Subtle falling water droplets dripping from temple roof/lintel edges
    if (dropletsRef.current) {
      for (let i = 0; i < dropletMeta.length; i++) {
        const d = dropletMeta[i];
        const life = (t * d.speed + d.phase) % 1;
        const y = d.topY * (1 - life * life);
        const stretch = 0.75 + life * 1.15;
        dummy.position.set(d.x, y, d.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, stretch, 1);
        dummy.updateMatrix();
        dropletsRef.current.setMatrixAt(i, dummy.matrix);
      }
      dropletsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  useEffect(() => {
    return () => {
      dustGeo.dispose();
      emberGeo.dispose();
      leafGeo.dispose();
      leafMat.dispose();
      dropletGeo.dispose();
      dropletMat.dispose();
      fogMats.forEach((m) => m.dispose());
      godRayMat.dispose();
    };
  }, [dustGeo, emberGeo, leafGeo, leafMat, dropletGeo, dropletMat, fogMats, godRayMat]);

  return (
    <group name="atmospheric_effects">
      {/* Floating golden ambient dust motes */}
      <points ref={dustRef} geometry={dustGeo} frustumCulled={false}>
        <pointsMaterial
          map={glowSprite}
          size={0.075}
          color="#f3d29b"
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>

      {/* Rising glowing fire embers */}
      <points ref={emberRef} geometry={emberGeo} frustumCulled={false}>
        <pointsMaterial
          map={glowSprite}
          size={0.1}
          color="#ff8c2c"
          transparent
          opacity={0.92}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>

      {/* Wind-blown fallen temple leaves */}
      <instancedMesh
        ref={leavesRef}
        args={[leafGeo, leafMat, leafCount]}
        frustumCulled={false}
      />

      {/* Restrained post-rain water droplets dripping from temple lintel edges */}
      <instancedMesh
        ref={dropletsRef}
        args={[dropletGeo, dropletMat, dropletCount]}
        frustumCulled={false}
        name="temple_edge_droplets"
      />

      {/* Drifting cliff valley & courtyard fog layers */}
      {fogMats.map((mat, i) => (
        <mesh
          key={i}
          material={mat}
          position={[i % 2 === 0 ? -1.5 : 1.8, 0.25 + i * 0.42, -2.5 - i * 4.2]}
          rotation={[-Math.PI / 2, 0, i * 0.4]}
        >
          <planeGeometry args={[26 + i * 8, 22 + i * 6]} />
        </mesh>
      ))}

      {/* Soft cinematic god rays entering through the ruined gateway */}
      <mesh
        material={godRayMat}
        position={[-1.4, 5.2, -9.2]}
        rotation={[0.26, 0.22, -0.34]}
      >
        <planeGeometry args={[14, 17]} />
      </mesh>
      <mesh
        material={godRayMat}
        position={[1.8, 5.8, -11.5]}
        rotation={[0.28, -0.1, -0.26]}
      >
        <planeGeometry args={[11, 16]} />
      </mesh>
    </group>
  );
}
