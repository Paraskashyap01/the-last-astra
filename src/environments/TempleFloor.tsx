import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { createSeededRandom } from '../utils/webgl';
import { fbm2D } from '../utils/noise';
import { ensureAOChannel, getPolyHavenPBR } from '../utils/pbrLoader';
import { getContactShadowTexture } from '../utils/textures';

interface TempleFloorProps {
  maxAnisotropy?: number;
  showMenuContactShadow?: boolean;
}

/** Organic shallow rainwater puddle reflecting the 2K dusk HDRI with gentle expanding drip ripples */
function RainPuddle({
  position,
  scale,
  seed,
  y = 0.009,
}: {
  position: [number, number, number];
  scale: [number, number];
  seed: number;
  y?: number;
}) {
  const rippleRef = useRef<THREE.Mesh>(null);
  const rippleMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const timeRef = useRef(0);

  const puddleGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const pts = 24;
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r =
        0.5 +
        0.11 * Math.sin(a * 3 + seed) +
        0.07 * Math.cos(a * 5 - seed * 1.4) +
        0.04 * Math.sin(a * 7 + seed * 0.7);
      const x = Math.cos(a) * r;
      const yPt = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, yPt);
      else shape.lineTo(x, yPt);
    }
    shape.closePath();
    const g = new THREE.ShapeGeometry(shape, 12);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [seed]);

  useEffect(() => () => puddleGeo.dispose(), [puddleGeo]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const cycle = (timeRef.current * 0.65 + seed * 0.37) % 1;
    if (rippleRef.current && rippleMatRef.current) {
      rippleRef.current.scale.setScalar(0.06 + cycle * 0.42);
      rippleMatRef.current.opacity = (1 - cycle) * 0.24;
    }
  });

  return (
    <group position={[position[0], y, position[2]]} scale={[scale[0], 1, scale[1]]}>
      <mesh geometry={puddleGeo} receiveShadow>
        <meshPhysicalMaterial
          color="#17202b"
          roughness={0.035}
          metalness={0.08}
          clearcoat={1.0}
          clearcoatRoughness={0.03}
          reflectivity={0.95}
          transparent
          opacity={0.78}
          envMapIntensity={1.65}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      <mesh ref={rippleRef} position={[0.08, 0.004, -0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.84, 0.94, 24]} />
        <meshBasicMaterial
          ref={rippleMatRef}
          color="#b7c9df"
          transparent
          opacity={0.18}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export function TempleFloor({ maxAnisotropy = 8, showMenuContactShadow = true }: TempleFloorProps) {
  const floorTex = useMemo(() => getPolyHavenPBR('mossy_cobblestone', 5, 5, maxAnisotropy), [maxAnisotropy]);
  const blockTex = useMemo(() => getPolyHavenPBR('large_sandstone_blocks', 2, 1, maxAnisotropy), [maxAnisotropy]);
  const cliffTex = useMemo(() => getPolyHavenPBR('mossy_rock', 4, 2, maxAnisotropy), [maxAnisotropy]);
  const mudTex = useMemo(() => getPolyHavenPBR('brown_mud_leaves_01', 4, 4, maxAnisotropy), [maxAnisotropy]);
  const contactShadowTex = useMemo(() => getContactShadowTexture(), []);

  // Irregular sculpted cliff rock base under the temple complex
  const { cliffGeo, rubbleGeo, stepGeo1, stepGeo2, slabGeo, bandGeo, curbGeo } = useMemo(() => {
    const cliff = new THREE.CylinderGeometry(13.2, 26.0, 15.0, 56, 10, false);
    const pos = cliff.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const radial = Math.hypot(x, z);
      if (y < 6.9 && radial > 3.5) {
        const n = fbm2D(Math.cos(angle) * 2.4 + 4.1, Math.sin(angle) * 2.4 + y * 0.28, 4, 71);
        const ridge = (n - 0.45) * 4.4;
        const scale = (radial + ridge) / Math.max(radial, 0.001);
        pos.setX(i, x * scale);
        pos.setZ(i, z * scale);
        if (y > 5.4) pos.setY(i, y + (n - 0.5) * 0.35);
      }
    }
    cliff.computeVertexNormals();
    ensureAOChannel(cliff);

    const slab = new THREE.CylinderGeometry(11.4, 12.2, 0.5, 56);
    ensureAOChannel(slab);

    const band = new THREE.CylinderGeometry(3.65, 3.85, 0.06, 48);
    ensureAOChannel(band);

    const rubble = new RoundedBoxGeometry(1, 0.5, 0.8, 2, 0.08);
    ensureAOChannel(rubble);

    const s1 = new RoundedBoxGeometry(2.05, 0.17, 0.52, 2, 0.032);
    ensureAOChannel(s1);
    const s2 = new RoundedBoxGeometry(1.82, 0.17, 0.52, 2, 0.032);
    ensureAOChannel(s2);

    const curb = new RoundedBoxGeometry(1.2, 0.65, 0.56, 2, 0.065);
    ensureAOChannel(curb);

    return { cliffGeo: cliff, rubbleGeo: rubble, stepGeo1: s1, stepGeo2: s2, slabGeo: slab, bandGeo: band, curbGeo: curb };
  }, []);

  useEffect(() => {
    return () => {
      cliffGeo.dispose();
      rubbleGeo.dispose();
      stepGeo1.dispose();
      stepGeo2.dispose();
      slabGeo.dispose();
      bandGeo.dispose();
      curbGeo.dispose();
    };
  }, [cliffGeo, rubbleGeo, stepGeo1, stepGeo2, slabGeo, bandGeo, curbGeo]);

  // Scattered beveled fallen masonry blocks & debris
  const rubbleData = useMemo(() => {
    const rng = createSeededRandom(4409);
    const items: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }> = [];
    for (let i = 0; i < 42; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 5.4 + rng() * 5.6;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (z > 4.2 && x > -2.5 && x < 4.5) continue;
      if (Math.hypot(x - SCENE_LAYOUT.veerPos[0], z - SCENE_LAYOUT.veerPos[2]) < 1.45) continue;
      items.push({
        pos: [x, 0.08 + rng() * 0.08, z],
        rot: [(rng() - 0.5) * 0.35, rng() * Math.PI * 2, (rng() - 0.5) * 0.3],
        scale: [0.28 + rng() * 0.62, 0.28 + rng() * 0.44, 0.26 + rng() * 0.56],
      });
    }
    return items;
  }, []);

  // Ancient carved stone parapet / vedika railing pillars & broken blocks around perimeter
  const curbBlocks = useMemo(() => {
    const rng = createSeededRandom(9127);
    const arr: Array<{ x: number; z: number; yaw: number; h: number; w: number; broken: boolean }> = [];
    const count = 28;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const deg = ((angle * 180) / Math.PI + 360) % 360;
      if (deg > 52 && deg < 128) continue;
      if (deg > 244 && deg < 296) continue;
      if (deg < 22 || deg > 338) continue; // East corridor opening
      if (deg > 158 && deg < 202) continue; // West corridor opening
      if (rng() < 0.2) continue;
      const r = 9.9 + (rng() - 0.5) * 0.14;
      arr.push({
        x: Math.cos(angle) * r,
        z: Math.sin(angle) * r,
        yaw: -angle + Math.PI / 2,
        h: 0.72 + rng() * 0.85,
        w: 0.92 + rng() * 0.45,
        broken: rng() < 0.38,
      });
    }
    return arr;
  }, []);

  // Dirt & fallen-leaf accumulation patches nestled along outer masonry & pillars
  const litterPatches = useMemo(() => {
    const rng = createSeededRandom(2029);
    const arr: Array<{ pos: [number, number, number]; scale: [number, number]; rot: number }> = [];
    for (let i = 0; i < 24; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 3.8 + rng() * 6.0;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.hypot(x - SCENE_LAYOUT.veerPos[0], z - SCENE_LAYOUT.veerPos[2]) < 1.2) continue;
      arr.push({
        pos: [x, 0.008, z],
        scale: [1.1 + rng() * 1.4, 0.9 + rng() * 1.2],
        rot: rng() * Math.PI * 2,
      });
    }
    return arr;
  }, []);

  const [px, , pz] = SCENE_LAYOUT.pedestalPos;

  return (
    <group name="temple_floor_system">
      {/* Main cliff mountain massif supporting the grand temple complex */}
      <mesh geometry={cliffGeo} position={[0, -7.75, -0.5]} receiveShadow>
        <meshStandardMaterial
          map={cliffTex.map}
          normalMap={cliffTex.normalMap}
          normalScale={new THREE.Vector2(1.15, 1.15)}
          roughnessMap={cliffTex.roughnessMap}
          aoMap={cliffTex.aoMap}
          aoMapIntensity={0.85}
          color="#6f6e6b"
          roughness={0.88}
          metalness={0.04}
        />
      </mesh>

      {/* Damp post-rain mossy ancient stone courtyard */}
      <mesh geometry={slabGeo} position={[0, -0.25, 0]} receiveShadow>
        <meshStandardMaterial
          map={floorTex.map}
          normalMap={floorTex.normalMap}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughnessMap={floorTex.roughnessMap}
          aoMap={floorTex.aoMap}
          aoMapIntensity={0.9}
          color="#7f8282"
          roughness={0.62} // Damp post-rain sheen driven by roughnessMap
          metalness={0.06}
          envMapIntensity={1.25}
        />
      </mesh>

      {/* Dirt & fallen-leaf accumulation near broken courtyard edges */}
      {litterPatches.map((m, i) => (
        <mesh
          key={`litter_${i}`}
          position={m.pos}
          rotation={[-Math.PI / 2, 0, m.rot]}
          scale={[m.scale[0], m.scale[1], 1]}
          receiveShadow
        >
          <circleGeometry args={[0.85, 14]} />
          <meshStandardMaterial
            map={mudTex.map}
            normalMap={mudTex.normalMap}
            roughnessMap={mudTex.roughnessMap}
            color="#665b4c"
            roughness={0.78}
            metalness={0.02}
            transparent
            opacity={0.72}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      ))}

      {/* Inner sanctuary raised stone band (top strictly at y = 0.06 — Veer stands cleanly here) */}
      <mesh geometry={bandGeo} position={[px, 0.03, pz]} receiveShadow>
        <meshStandardMaterial
          map={blockTex.map}
          normalMap={blockTex.normalMap}
          roughnessMap={blockTex.roughnessMap}
          aoMap={blockTex.aoMap}
          aoMapIntensity={0.85}
          color="#7a7b79"
          roughness={0.56}
          metalness={0.07}
          envMapIntensity={1.3}
        />
      </mesh>

      {/* Reflective rainwater puddles scattered across the damp courtyard */}
      <RainPuddle position={[-1.4, 0, 1.85]} scale={[2.3, 1.6]} seed={1.2} />
      <RainPuddle position={[1.15, 0, 2.85]} scale={[1.95, 1.25]} seed={2.9} />
      <RainPuddle position={[-2.9, 0, -1.2]} scale={[2.1, 1.4]} seed={4.1} />
      <RainPuddle position={[3.65, 0, -0.3]} scale={[1.65, 1.2]} seed={5.6} />

      {/* Raised octagonal sanctum dais beneath the divine bow */}
      <mesh position={[px, 0.16, pz]} castShadow receiveShadow>
        <cylinderGeometry args={[2.55, 2.75, 0.24, 8]} />
        <meshStandardMaterial
          map={blockTex.map}
          normalMap={blockTex.normalMap}
          roughnessMap={blockTex.roughnessMap}
          color="#767673"
          roughness={0.62}
          metalness={0.06}
        />
      </mesh>

      {/* Carved tier directly under pedestal */}
      <mesh position={[px, 0.36, pz]} castShadow receiveShadow>
        <cylinderGeometry args={[1.95, 2.15, 0.16, 16]} />
        <meshStandardMaterial
          map={blockTex.map}
          normalMap={blockTex.normalMap}
          roughnessMap={blockTex.roughnessMap}
          color="#85837e"
          roughness={0.58}
          metalness={0.08}
        />
      </mesh>

      {/* Subtle golden inlaid stone rim around the dais */}
      <mesh position={[px, 0.445, pz]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.76, 1.84, 32]} />
        <meshStandardMaterial
          color="#b98a42"
          roughness={0.32}
          metalness={0.88}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Beveled front-side stone stairs leading onto the dais */}
      <mesh geometry={stepGeo1} position={[px, 0.09, pz + 2.68]} rotation={[0, 0.03, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={blockTex.map}
          normalMap={blockTex.normalMap}
          roughnessMap={blockTex.roughnessMap}
          color="#72726f"
          roughness={0.68}
        />
      </mesh>
      <mesh geometry={stepGeo2} position={[px, 0.26, pz + 2.26]} rotation={[0, -0.02, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={blockTex.map}
          normalMap={blockTex.normalMap}
          roughnessMap={blockTex.roughnessMap}
          color="#787774"
          roughness={0.66}
        />
      </mesh>

      {/* Rear broken monumental staircase descending toward the Himalayan valley */}
      {[0, 1, 2, 3, 4].map((stepIdx) => (
        <mesh
          key={`rear_step_${stepIdx}`}
          position={[0.45, -0.14 - stepIdx * 0.26, -10.0 - stepIdx * 0.78]}
          rotation={[0, (stepIdx % 2 === 0 ? 1 : -1) * 0.022, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[5.2 - stepIdx * 0.2, 0.26, 0.84]} />
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#686865"
            roughness={0.72}
          />
        </mesh>
      ))}

      {/* Contact shadow under menu hero Veer (hidden during playable third-person exploration) */}
      {showMenuContactShadow && (
        <mesh
          position={[SCENE_LAYOUT.veerPos[0], 0.064, SCENE_LAYOUT.veerPos[2]]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[2.35, 2.35]} />
          <meshBasicMaterial
            map={contactShadowTex}
            transparent
            opacity={0.85}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      {/* Ancient stone railing / vedika perimeter blocks (beveled) */}
      {curbBlocks.map((b, i) => (
        <mesh
          key={`curb_${i}`}
          geometry={curbGeo}
          position={[b.x, b.h * 0.36 - 0.06, b.z]}
          scale={[b.w, b.h, 1]}
          rotation={[b.broken ? 0.07 : 0, b.yaw, b.broken ? -0.05 : 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            aoMap={blockTex.aoMap}
            aoMapIntensity={0.8}
            color="#6e6f6b"
            roughness={0.72}
          />
        </mesh>
      ))}

      {/* Scattered beveled fallen masonry debris */}
      {rubbleData.map((r, i) => (
        <mesh
          key={`rubble_${i}`}
          geometry={rubbleGeo}
          position={r.pos}
          rotation={r.rot}
          scale={r.scale}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={cliffTex.map}
            normalMap={cliffTex.normalMap}
            roughnessMap={cliffTex.roughnessMap}
            color={i % 3 === 0 ? '#5c5d5a' : '#6d6d6a'}
            roughness={0.76}
          />
        </mesh>
      ))}
    </group>
  );
}
