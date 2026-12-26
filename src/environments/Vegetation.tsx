import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSeededRandom } from '../utils/webgl';
import {
  getFernFrondAlphaTexture,
  getFlowerClusterTexture,
  getGrassTuftAlphaTexture,
  getPineBoughAlphaTexture,
  getPolyHavenPBR,
} from '../utils/pbrLoader';
import { SCENE_LAYOUT } from '../config/sceneLayout';

/** Shared zero-allocation player position driving nearby grass & fern bend */
export const playerFoliagePosRef = { x: 999, y: 0, z: 999, active: 0 };

interface VegetationProps {
  grassCount: number;
  maxAnisotropy?: number;
}

/** Builds a 3-card intersecting tuft geometry rooted at y = 0 for realistic alpha-cutout volume. */
function buildCrossedTuftGeo(width: number, height: number, cards = 3): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < cards; i++) {
    const p = new THREE.PlaneGeometry(width, height, 1, 2);
    p.translate(0, height * 0.5, 0);
    p.rotateY((i / cards) * Math.PI);
    parts.push(p);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

/** Builds an arched fern cluster of 6 outward-fanning frond cards rooted at y = 0. */
function buildFernClusterGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const p = new THREE.PlaneGeometry(0.46, 0.72, 1, 3);
    p.translate(0, 0.36, 0);
    // Curve frond slightly outward like a natural Himalayan fern
    const pos = p.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = Math.max(0, y / 0.72);
      pos.setZ(v, t * t * 0.24);
    }
    p.computeVertexNormals();
    p.rotateX(0.55 + (i % 2) * 0.22);
    p.rotateY((i / count) * Math.PI * 2 + (i % 2) * 0.18);
    parts.push(p);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

/** Builds a layered Himalayan deodar pine bough canopy made of crossed tilted needle-bough cards. */
function buildPineCanopyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tiers = [
    { y: 1.5, w: 3.4, h: 3.4, tilt: 0.42 },
    { y: 2.35, w: 3.0, h: 3.0, tilt: 0.46 },
    { y: 3.25, w: 2.55, h: 2.55, tilt: 0.5 },
    { y: 4.1, w: 2.05, h: 2.05, tilt: 0.52 },
    { y: 4.9, w: 1.55, h: 1.55, tilt: 0.55 },
    { y: 5.55, w: 1.05, h: 1.05, tilt: 0.58 },
  ];
  tiers.forEach((tier, ti) => {
    for (let k = 0; k < 2; k++) {
      const p = new THREE.PlaneGeometry(tier.w, tier.h, 1, 1);
      p.rotateX(-Math.PI / 2 + (k === 0 ? tier.tilt * 0.4 : -tier.tilt * 0.35));
      p.rotateY(ti * 0.9 + k * (Math.PI * 0.5));
      p.translate(0, tier.y, 0);
      parts.push(p);
    }
    // Crossed upright card for full side silhouette
    const vCard = new THREE.PlaneGeometry(tier.w * 0.85, 1.35, 1, 1);
    vCard.rotateY(ti * 1.15);
    vCard.translate(0, tier.y + 0.12, 0);
    parts.push(vCard);
  });
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

/** Attaches a safe GPU wind sway shader to an alpha-cutout instanced foliage material. */
function attachWindShader(
  mat: THREE.MeshStandardMaterial,
  swayAmp: number,
  swayFreq: number,
  heightScale: number,
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uPlayerPos = { value: new THREE.Vector3(999, 0, 999) };
    shader.uniforms.uPlayerBend = { value: 0 };
    mat.userData.shader = shader;
    shader.vertexShader =
      'uniform float uTime;\nuniform vec3 uPlayerPos;\nuniform float uPlayerBend;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hFactor = clamp(position.y * ${heightScale.toFixed(3)}, 0.0, 2.0);
      float instX = instanceMatrix[3][0];
      float instZ = instanceMatrix[3][2];
      float gust = sin(uTime * ${swayFreq.toFixed(2)} + instX * 0.9 + instZ * 0.7) * ${swayAmp.toFixed(4)};
      float flutter = cos(uTime * ${(swayFreq * 2.15).toFixed(2)} + instX * 2.1 - instZ * 1.4) * ${(swayAmp * 0.32).toFixed(4)};
      transformed.x += (gust + flutter) * hFactor;
      transformed.z += gust * 0.45 * hFactor;
      // Subtle bend away from Veer when walking through tufts
      vec2 toInst = vec2(instX - uPlayerPos.x, instZ - uPlayerPos.z);
      float pDist = length(toInst);
      float pPush = (1.0 - smoothstep(0.15, 1.15, pDist)) * uPlayerBend * hFactor;
      if (pDist > 0.01 && pPush > 0.001) {
        vec2 pushDir = toInst / pDist;
        transformed.x += pushDir.x * pPush * 0.24;
        transformed.z += pushDir.y * pPush * 0.24;
        transformed.y -= pPush * 0.08;
      }
      `,
    );
  };
}

/**
 * Rich, instanced Himalayan temple vegetation using alpha-cutout sprite cards
 * and real Poly Haven PBR moss/bark maps:
 * - Dense alpha-mapped grass tufts emerging from stone crevices
 * - Arched fern clusters along damp terrace edges & pillar bases
 * - Low mountain bushes & subtle marigold/ivory blossoms
 * - Mossy ground cushions clinging to cracked slabs
 * - Distant Himalayan deodar pine forest framing cliff flanks (bark trunks + bough canopies)
 */
export function Vegetation({ grassCount, maxAnisotropy = 8 }: VegetationProps) {
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const fernRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const flowerRef = useRef<THREE.InstancedMesh>(null);
  const mossRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);

  const grassTex = useMemo(() => getGrassTuftAlphaTexture(), []);
  const fernTex = useMemo(() => getFernFrondAlphaTexture(), []);
  const pineTex = useMemo(() => getPineBoughAlphaTexture(), []);
  const flowerTex = useMemo(() => getFlowerClusterTexture(), []);
  const barkPBR = useMemo(() => getPolyHavenPBR('bark_brown_02', 1, 2.5, maxAnisotropy), [maxAnisotropy]);
  const mossPBR = useMemo(() => getPolyHavenPBR('mossy_rock', 1.2, 1.2, maxAnisotropy), [maxAnisotropy]);

  const fernCount = Math.max(20, Math.round(grassCount * 0.14));
  const bushCount = Math.max(12, Math.round(grassCount * 0.06));
  const flowerCount = Math.max(14, Math.round(grassCount * 0.08));
  const mossCount = Math.max(18, Math.round(grassCount * 0.12));
  const pineCount = 42;

  const { grassGeo, fernGeo, bushGeo, flowerGeo, mossGeo, trunkGeo, canopyGeo } = useMemo(() => {
    const tGeo = new THREE.CylinderGeometry(0.11, 0.28, 4.6, 7);
    tGeo.translate(0, 2.3, 0);
    const mGeo = new THREE.SphereGeometry(0.32, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
    mGeo.scale(1.4, 0.24, 1.15);
    return {
      grassGeo: buildCrossedTuftGeo(0.46, 0.42, 3),
      fernGeo: buildFernClusterGeo(),
      bushGeo: buildCrossedTuftGeo(1.15, 0.82, 3),
      flowerGeo: buildCrossedTuftGeo(0.36, 0.34, 2),
      mossGeo: mGeo,
      trunkGeo: tGeo,
      canopyGeo: buildPineCanopyGeo(),
    };
  }, []);

  const { grassMat, fernMat, bushMat, flowerMat, mossMat, trunkMat, canopyMat } = useMemo(() => {
    const gM = new THREE.MeshStandardMaterial({
      map: grassTex,
      alphaTest: 0.32,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    attachWindShader(gM, 0.065, 1.9, 2.4);

    const fM = new THREE.MeshStandardMaterial({
      map: fernTex,
      alphaTest: 0.28,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    attachWindShader(fM, 0.055, 1.45, 1.5);

    const bM = new THREE.MeshStandardMaterial({
      map: pineTex,
      alphaTest: 0.28,
      color: '#5a6e4a',
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    attachWindShader(bM, 0.038, 1.15, 1.1);

    const flM = new THREE.MeshStandardMaterial({
      map: flowerTex,
      alphaTest: 0.35,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    attachWindShader(flM, 0.05, 1.75, 2.2);

    const msM = new THREE.MeshStandardMaterial({
      map: mossPBR.map,
      normalMap: mossPBR.normalMap,
      roughnessMap: mossPBR.roughnessMap,
      color: '#4c5f3a',
      roughness: 0.94,
      metalness: 0.0,
    });

    const trM = new THREE.MeshStandardMaterial({
      map: barkPBR.map,
      normalMap: barkPBR.normalMap,
      roughnessMap: barkPBR.roughnessMap,
      color: '#6b5c4d',
      roughness: 0.95,
      metalness: 0.0,
    });

    const cnM = new THREE.MeshStandardMaterial({
      map: pineTex,
      alphaTest: 0.26,
      color: '#738570',
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    attachWindShader(cnM, 0.09, 0.72, 0.22);

    return {
      grassMat: gM,
      fernMat: fM,
      bushMat: bM,
      flowerMat: flM,
      mossMat: msM,
      trunkMat: trM,
      canopyMat: cnM,
    };
  }, [grassTex, fernTex, pineTex, flowerTex, barkPBR, mossPBR]);

  useEffect(() => {
    const rng = createSeededRandom(5521);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const [px, , pz] = SCENE_LAYOUT.pedestalPos;
    const [vx, , vz] = SCENE_LAYOUT.veerPos;

    const isBlocked = (x: number, z: number, minPedestal = 2.45) => {
      if (Math.hypot(x - px, z - pz) < minPedestal) return true;
      // Keep Veer's standing pad clear so foliage never intersects his boots
      if (Math.hypot(x - vx, z - vz) < 1.15) return true;
      // Keep immediate camera sightline lane relatively clear
      if (Math.abs(x - 0.1) < 1.35 && z > 1.8 && z < 6.8) return true;
      return false;
    };

    // 1. Grass tufts clinging to temple slab cracks and terrace edges
    if (grassRef.current) {
      let placed = 0;
      let attempts = 0;
      while (placed < grassCount && attempts < grassCount * 6) {
        attempts++;
        const angle = rng() * Math.PI * 2;
        const dist = 2.6 + rng() * 7.4;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (isBlocked(x, z, 2.5)) continue;
        // Favor edges and perimeter where ancient moss & grass invade
        if (dist < 4.5 && rng() < 0.45) continue;

        dummy.position.set(x, -0.01, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const s = 0.65 + rng() * 0.95;
        dummy.scale.set(s, s * (0.75 + rng() * 0.65), s);
        dummy.updateMatrix();
        grassRef.current.setMatrixAt(placed, dummy.matrix);

        color.setHSL(0.2 + (rng() - 0.5) * 0.06, 0.25 + rng() * 0.16, 0.72 + rng() * 0.26);
        grassRef.current.setColorAt(placed, color);
        placed++;
      }
      grassRef.current.count = placed;
      grassRef.current.instanceMatrix.needsUpdate = true;
      if (grassRef.current.instanceColor) grassRef.current.instanceColor.needsUpdate = true;
      grassRef.current.computeBoundingSphere();
    }

    // 2. Lush arched Himalayan ferns near outer pillars & shaded damp ledges
    if (fernRef.current) {
      let placed = 0;
      let attempts = 0;
      while (placed < fernCount && attempts < fernCount * 8) {
        attempts++;
        const side = rng() > 0.48 ? 1 : -1;
        const x = side * (2.6 + rng() * 5.8);
        const z = -6.8 + rng() * 11.4;
        if (isBlocked(x, z, 2.9)) continue;
        dummy.position.set(x, 0.0, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const s = 0.75 + rng() * 0.85;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        fernRef.current.setMatrixAt(placed, dummy.matrix);

        color.setHSL(0.24 + (rng() - 0.5) * 0.05, 0.28 + rng() * 0.12, 0.72 + rng() * 0.22);
        fernRef.current.setColorAt(placed, color);
        placed++;
      }
      fernRef.current.count = placed;
      fernRef.current.instanceMatrix.needsUpdate = true;
      if (fernRef.current.instanceColor) fernRef.current.instanceColor.needsUpdate = true;
      fernRef.current.computeBoundingSphere();
    }

    // 3. Low dense mountain shrubs along cliff perimeter & ruined walls
    if (bushRef.current) {
      let placed = 0;
      let attempts = 0;
      while (placed < bushCount && attempts < bushCount * 10) {
        attempts++;
        const x = (rng() - 0.5) * 18.5;
        const z = -8.6 + rng() * 12.2;
        if (Math.abs(x) < 3.8 && z > -5.5) continue;
        if (isBlocked(x, z, 3.6)) continue;
        dummy.position.set(x, -0.04, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const s = 0.8 + rng() * 0.85;
        dummy.scale.set(s * 1.15, s * 0.9, s * 1.15);
        dummy.updateMatrix();
        bushRef.current.setMatrixAt(placed, dummy.matrix);

        color.setHSL(0.22 + (rng() - 0.5) * 0.06, 0.22 + rng() * 0.1, 0.62 + rng() * 0.24);
        bushRef.current.setColorAt(placed, color);
        placed++;
      }
      bushRef.current.count = placed;
      bushRef.current.instanceMatrix.needsUpdate = true;
      if (bushRef.current.instanceColor) bushRef.current.instanceColor.needsUpdate = true;
      bushRef.current.computeBoundingSphere();
    }

    // 4. Subtle alpine ivory & marigold wildflowers nestled among outer grass
    if (flowerRef.current) {
      let placed = 0;
      let attempts = 0;
      while (placed < flowerCount && attempts < flowerCount * 8) {
        attempts++;
        const angle = rng() * Math.PI * 2;
        const dist = 3.6 + rng() * 5.2;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (isBlocked(x, z, 3.2)) continue;
        dummy.position.set(x, 0.0, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const s = 0.72 + rng() * 0.62;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        flowerRef.current.setMatrixAt(placed, dummy.matrix);

        color.setRGB(0.88 + rng() * 0.12, 0.85 + rng() * 0.12, 0.8 + rng() * 0.16);
        flowerRef.current.setColorAt(placed, color);
        placed++;
      }
      flowerRef.current.count = placed;
      flowerRef.current.instanceMatrix.needsUpdate = true;
      if (flowerRef.current.instanceColor) flowerRef.current.instanceColor.needsUpdate = true;
      flowerRef.current.computeBoundingSphere();
    }

    // 5. Damp moss cushions creeping across slab edges & steps
    if (mossRef.current) {
      let placed = 0;
      let attempts = 0;
      while (placed < mossCount && attempts < mossCount * 6) {
        attempts++;
        const x = (rng() - 0.5) * 14.5;
        const z = -7.0 + rng() * 10.5;
        if (isBlocked(x, z, 2.7)) continue;
        dummy.position.set(x, -0.015, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        const s = 0.7 + rng() * 1.45;
        dummy.scale.set(s, 0.65 + rng() * 0.6, s * (0.75 + rng() * 0.5));
        dummy.updateMatrix();
        mossRef.current.setMatrixAt(placed, dummy.matrix);
        color.setHSL(0.24 + (rng() - 0.5) * 0.05, 0.25 + rng() * 0.12, 0.6 + rng() * 0.22);
        mossRef.current.setColorAt(placed, color);
        placed++;
      }
      mossRef.current.count = placed;
      mossRef.current.instanceMatrix.needsUpdate = true;
      if (mossRef.current.instanceColor) mossRef.current.instanceColor.needsUpdate = true;
      mossRef.current.computeBoundingSphere();
    }

    // 6. Distant Himalayan deodar pine forest clinging to left/right cliff flanks & deep ledges
    // Strictly kept out of the central vista behind the Divine Bow so sky contrast stays clean.
    if (trunkRef.current && canopyRef.current) {
      let placed = 0;
      const bands = [
        // Left cliff flank forest
        { xMin: -28, xMax: -10.5, zMin: -28, zMax: -8.5, yBase: -4.2 },
        // Right cliff flank forest
        { xMin: 9.5, xMax: 29, zMin: -29, zMax: -8.0, yBase: -4.6 },
        // Deep lower valley ridge tree line
        { xMin: -36, xMax: 36, zMin: -36, zMax: -22, yBase: -9.8 },
      ];
      for (let i = 0; i < pineCount; i++) {
        const b = bands[i % bands.length];
        let x = b.xMin + rng() * (b.xMax - b.xMin);
        const z = b.zMin + rng() * (b.zMax - b.zMin);
        // Keep central gap behind bow clean
        if (Math.abs(x - 0.7) < 7.2 && z > -24) {
          x = x < 0.7 ? -8.5 - rng() * 8 : 8.5 + rng() * 8;
        }
        const y = b.yBase + rng() * 2.6 - Math.abs(x) * 0.05;
        const s = 0.85 + rng() * 1.1;
        const lean = (rng() - 0.5) * 0.07;

        dummy.position.set(x, y, z);
        dummy.rotation.set(lean, rng() * Math.PI * 2, lean * 0.7);
        dummy.scale.set(s, s * (0.9 + rng() * 0.45), s);
        dummy.updateMatrix();
        trunkRef.current.setMatrixAt(placed, dummy.matrix);
        canopyRef.current.setMatrixAt(placed, dummy.matrix);

        const shade = 0.52 + rng() * 0.34;
        color.setRGB(shade * 0.86, shade, shade * 0.9);
        canopyRef.current.setColorAt(placed, color);
        placed++;
      }
      trunkRef.current.count = placed;
      canopyRef.current.count = placed;
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopyRef.current.instanceMatrix.needsUpdate = true;
      if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
      canopyRef.current.computeBoundingSphere();
    }
  }, [grassCount, fernCount, bushCount, flowerCount, mossCount]);

  const timeRef = useRef(0);
  const animatedMats = useMemo(
    () => [grassMat, fernMat, bushMat, flowerMat, canopyMat],
    [grassMat, fernMat, bushMat, flowerMat, canopyMat],
  );

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    for (let i = 0; i < animatedMats.length; i++) {
      const sh = animatedMats[i].userData.shader;
      if (sh) {
        sh.uniforms.uTime.value = timeRef.current;
        if (sh.uniforms.uPlayerPos) {
          sh.uniforms.uPlayerPos.value.set(
            playerFoliagePosRef.x,
            playerFoliagePosRef.y,
            playerFoliagePosRef.z,
          );
          sh.uniforms.uPlayerBend.value = playerFoliagePosRef.active;
        }
      }
    }
  });

  useEffect(() => {
    return () => {
      grassGeo.dispose();
      fernGeo.dispose();
      bushGeo.dispose();
      flowerGeo.dispose();
      mossGeo.dispose();
      trunkGeo.dispose();
      canopyGeo.dispose();
      grassMat.dispose();
      fernMat.dispose();
      bushMat.dispose();
      flowerMat.dispose();
      mossMat.dispose();
      trunkMat.dispose();
      canopyMat.dispose();
    };
  }, [
    grassGeo,
    fernGeo,
    bushGeo,
    flowerGeo,
    mossGeo,
    trunkGeo,
    canopyGeo,
    grassMat,
    fernMat,
    bushMat,
    flowerMat,
    mossMat,
    trunkMat,
    canopyMat,
  ]);

  return (
    <group name="temple_vegetation">
      <instancedMesh
        ref={grassRef}
        args={[grassGeo, grassMat, grassCount]}
        receiveShadow
        name="instanced_grass_tufts"
      />
      <instancedMesh
        ref={fernRef}
        args={[fernGeo, fernMat, fernCount]}
        receiveShadow
        name="instanced_ferns"
      />
      <instancedMesh
        ref={bushRef}
        args={[bushGeo, bushMat, bushCount]}
        castShadow
        receiveShadow
        name="instanced_bushes"
      />
      <instancedMesh
        ref={flowerRef}
        args={[flowerGeo, flowerMat, flowerCount]}
        name="instanced_mountain_flowers"
      />
      <instancedMesh
        ref={mossRef}
        args={[mossGeo, mossMat, mossCount]}
        receiveShadow
        name="instanced_moss_cushions"
      />
      <instancedMesh
        ref={trunkRef}
        args={[trunkGeo, trunkMat, pineCount]}
        name="himalayan_pine_trunks"
      />
      <instancedMesh
        ref={canopyRef}
        args={[canopyGeo, canopyMat, pineCount]}
        name="himalayan_pine_canopies"
      />
    </group>
  );
}
