import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { fbm2D, ridgedFbm2D } from '../utils/noise';
import { createCloudLayerMaterial } from '../shaders/cloudShader';
import { createMountainMaterial, createWaterfallMaterial } from '../shaders/mountainShader';
import { getPolyHavenPBR } from '../utils/pbrLoader';
import { createSeededRandom } from '../utils/webgl';

interface HimalayanBackdropProps {
  maxAnisotropy?: number;
}

/**
 * Generates an eroded, domain-warped Himalayan mountain ridge mesh.
 * Combines multi-octave ridged multifractal noise with gentle valley erosion curves
 * to produce dramatic high-altitude peaks and cliff faces.
 */
function buildHimalayanRidge(
  width: number,
  depth: number,
  segX: number,
  segZ: number,
  heightScale: number,
  seed: number,
  saddleCenter = 0.05,
): { geometry: THREE.BufferGeometry; minY: number; maxY: number } {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / width;
    const nz = z / depth;

    const warpX = fbm2D(nx * 2.8 + seed, nz * 2.4 + seed * 0.5, 3, seed + 17) - 0.5;
    const warpZ = fbm2D(nx * 2.2 - seed * 0.3, nz * 2.9 + seed, 3, seed + 41) - 0.5;

    const ridge = ridgedFbm2D(
      (nx + warpX * 0.14) * 4.4 + seed * 0.6,
      (nz + warpZ * 0.14) * 3.1 + seed * 0.9,
      6,
      seed,
    );
    const detail = fbm2D(nx * 14.0 + seed, nz * 10.0, 3, seed + 91) * 0.09;

    const zEnv = Math.pow(Math.max(0, 1.0 - Math.pow(nz * 1.92, 2)), 1.3);
    const passDip = 1.0 - 0.36 * Math.exp(-Math.pow((nx - saddleCenter) * 3.2, 2));
    const shoulder = 0.72 + 0.56 * Math.pow(Math.abs(nx) * 1.55, 1.15);

    const h = Math.max(0, (ridge * 0.92 + detail) * heightScale * zEnv * passDip * shoulder);
    pos.setY(i, h);
    if (h < minY) minY = h;
    if (h > maxY) maxY = h;
  }

  geo.computeVertexNormals();
  return { geometry: geo, minY, maxY };
}

export function HimalayanBackdrop({ maxAnisotropy = 8 }: HimalayanBackdropProps) {
  const timeRef = useRef(0);

  // Real CC0 Poly Haven cliff rock texture maps
  const cliffPBR = useMemo(() => getPolyHavenPBR('cliff_side', 1, 1, maxAnisotropy), [maxAnisotropy]);

  // Three staggered high-detail Himalayan ranges for deep aerial layering
  const ridge1 = useMemo(() => buildHimalayanRidge(148, 42, 136, 40, 24, 19, 0.04), []);
  const ridge2 = useMemo(() => buildHimalayanRidge(215, 54, 152, 42, 39, 67, -0.06), []);
  const ridge3 = useMemo(() => buildHimalayanRidge(295, 66, 156, 36, 58, 137, 0.08), []);

  const mat1 = useMemo(
    () => createMountainMaterial(ridge1.minY, ridge1.maxY, 0.95, 0.94, cliffPBR.map, cliffPBR.normalMap),
    [ridge1, cliffPBR],
  );
  const mat2 = useMemo(
    () => createMountainMaterial(ridge2.minY, ridge2.maxY, 1.28, 0.86, cliffPBR.map, cliffPBR.normalMap),
    [ridge2, cliffPBR],
  );
  const mat3 = useMemo(
    () => createMountainMaterial(ridge3.minY, ridge3.maxY, 1.75, 0.72, cliffPBR.map, cliffPBR.normalMap),
    [ridge3, cliffPBR],
  );

  // Distant cascading mountain waterfalls on the left & right near-range cliffs
  const waterfallMat1 = useMemo(() => createWaterfallMaterial(1.3), []);
  const waterfallMat2 = useMemo(() => createWaterfallMaterial(4.9), []);

  // Storm-lit valley cloud banks & high drifting cloud deck
  const valleyCloud1 = useMemo(() => createCloudLayerMaterial(2.2, 0.6), []);
  const valleyCloud2 = useMemo(() => createCloudLayerMaterial(5.7, 0.48), []);
  const highCloud = useMemo(() => createCloudLayerMaterial(8.4, 0.34), []);

  // Distant birds gliding calmly across the mountain pass
  const birdsRef = useRef<THREE.Group>(null);
  const birdConfigs = useMemo(() => {
    const rng = createSeededRandom(3083);
    return Array.from({ length: 12 }, (_, i) => ({
      id: i,
      centerX: -10 + rng() * 26,
      centerY: 8 + rng() * 11,
      centerZ: -44 - rng() * 28,
      radius: 5 + rng() * 9,
      speed: 0.12 + rng() * 0.12,
      phase: rng() * Math.PI * 2,
      flapSpeed: 3.1 + rng() * 1.8,
      scale: 0.5 + rng() * 0.45,
    }));
  }, []);

  const wingGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.55, 0.15);
    geo.translate(0.275, 0, 0);
    return geo;
  }, []);

  const birdMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#1b2230', side: THREE.DoubleSide }),
    [],
  );

  useEffect(() => {
    return () => {
      ridge1.geometry.dispose();
      ridge2.geometry.dispose();
      ridge3.geometry.dispose();
      mat1.dispose();
      mat2.dispose();
      mat3.dispose();
      waterfallMat1.dispose();
      waterfallMat2.dispose();
      valleyCloud1.dispose();
      valleyCloud2.dispose();
      highCloud.dispose();
      wingGeo.dispose();
      birdMat.dispose();
    };
  }, [
    ridge1,
    ridge2,
    ridge3,
    mat1,
    mat2,
    mat3,
    waterfallMat1,
    waterfallMat2,
    valleyCloud1,
    valleyCloud2,
    highCloud,
    wingGeo,
    birdMat,
  ]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;

    valleyCloud1.uniforms.uTime.value = t;
    valleyCloud2.uniforms.uTime.value = t * 0.72;
    highCloud.uniforms.uTime.value = t * 0.45;
    waterfallMat1.uniforms.uTime.value = t;
    waterfallMat2.uniforms.uTime.value = t * 0.92;

    if (birdsRef.current) {
      const children = birdsRef.current.children;
      for (let i = 0; i < birdConfigs.length; i++) {
        const b = birdConfigs[i];
        const grp = children[i] as THREE.Group;
        if (!grp) continue;
        const ang = t * b.speed + b.phase;
        grp.position.set(
          b.centerX + Math.cos(ang) * b.radius,
          b.centerY + Math.sin(t * 0.55 + b.phase) * 0.7,
          b.centerZ + Math.sin(ang) * (b.radius * 0.6),
        );
        grp.rotation.y = -ang + Math.PI / 2;
        const flap = Math.sin(t * b.flapSpeed + b.phase * 3.0) * 0.42;
        if (grp.children[0] && grp.children[1]) {
          grp.children[0].rotation.z = flap;
          grp.children[1].rotation.z = -flap;
        }
      }
    }
  });

  return (
    <group name="himalayan_backdrop">
      {/* Three staggered ridged snow-capped mountain ranges with real cliff_side PBR */}
      <mesh geometry={ridge1.geometry} material={mat1} position={[2, -14.2, -38]} />
      <mesh geometry={ridge2.geometry} material={mat2} position={[-6, -15.5, -72]} />
      <mesh geometry={ridge3.geometry} material={mat3} position={[4, -17.0, -112]} />

      {/* Distant animated waterfalls plunging into the valley clouds */}
      <mesh material={waterfallMat1} position={[-19.5, -3.2, -32.2]} rotation={[0.08, 0.24, 0]}>
        <planeGeometry args={[1.45, 9.8]} />
      </mesh>
      <mesh material={waterfallMat2} position={[21.5, -2.4, -34.5]} rotation={[0.06, -0.26, 0]}>
        <planeGeometry args={[1.85, 11.4]} />
      </mesh>

      {/* Deep valley floor matching cool aerial haze */}
      <mesh position={[0, -24, -60]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[340, 260]} />
        <meshBasicMaterial color="#1d2535" />
      </mesh>

      {/* Low cloud bank resting inside the deep Himalayan valley */}
      <mesh material={valleyCloud1} position={[4, -3.5, -28]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[132, 21]} />
      </mesh>
      <mesh material={valleyCloud2} position={[-6, 0.4, -55]} rotation={[-0.08, 0, 0]}>
        <planeGeometry args={[180, 28]} />
      </mesh>
      <mesh material={highCloud} position={[0, 12.8, -88]}>
        <planeGeometry args={[218, 24]} />
      </mesh>

      {/* Distant birds gliding across the misty pass */}
      <group ref={birdsRef}>
        {birdConfigs.map((b) => (
          <group key={b.id} scale={b.scale}>
            <mesh geometry={wingGeo} material={birdMat} rotation={[-Math.PI / 2, 0, 0]} />
            <mesh geometry={wingGeo} material={birdMat} rotation={[-Math.PI / 2, Math.PI, 0]} />
          </group>
        ))}
      </group>
    </group>
  );
}
