import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createFlameMaterial, createHeatShimmerMaterial } from '../shaders/flameShader';
import { getContactShadowTexture } from '../utils/textures';
import {
  ensureAOChannel,
  getPolyHavenPBR,
  getSmokePuffTexture,
} from '../utils/pbrLoader';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';

interface TorchProps {
  position: [number, number, number];
  seed: number;
  withLight?: boolean;
  scale?: number;
  shadowTex: THREE.CanvasTexture;
  smokeTex: THREE.CanvasTexture;
  metalPBR: ReturnType<typeof getPolyHavenPBR>;
  stonePBR: ReturnType<typeof getPolyHavenPBR>;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
  torchIndex?: number;
}

/**
 * Standing ancient Indian patinated bronze ceremonial brazier torch.
 * Uses multi-layer transparent turbulent fire plumes (outer orange, mid gold-yellow,
 * white-hot inner core), rising smoke puffs, subtle heat shimmer, charred ash bed
 * (no visible glowing orange ball!), and warm flickering point light illumination.
 */
function CeremonialTorch({
  position,
  seed,
  withLight = true,
  scale = 1,
  shadowTex,
  smokeTex,
  metalPBR,
  stonePBR,
  awakeningRef,
  torchIndex = 0,
}: TorchProps) {
  const outerFlame = useMemo(() => createFlameMaterial(seed, 0), [seed]);
  const midFlame = useMemo(() => createFlameMaterial(seed + 1.9, 1), [seed]);
  const coreFlame = useMemo(() => createFlameMaterial(seed + 3.7, 2), [seed]);
  const shimmerMat = useMemo(() => createHeatShimmerMaterial(seed), [seed]);

  const lightRef = useRef<THREE.PointLight>(null);
  const flameGroupRef = useRef<THREE.Group>(null);
  const smokeGroupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  const smokeCount = 5;
  const smokeMeta = useMemo(
    () =>
      Array.from({ length: smokeCount }, (_, i) => ({
        phase: i / smokeCount,
        speed: 0.24 + (i % 3) * 0.045,
        driftX: 0.28 + (i % 2) * 0.14,
        driftZ: ((i % 3) - 1) * 0.12,
      })),
    [],
  );

  useEffect(() => {
    return () => {
      outerFlame.dispose();
      midFlame.dispose();
      coreFlame.dispose();
      shimmerMat.dispose();
    };
  }, [outerFlame, midFlame, coreFlame, shimmerMat]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    outerFlame.uniforms.uTime.value = t;
    midFlame.uniforms.uTime.value = t;
    coreFlame.uniforms.uTime.value = t;
    shimmerMat.uniforms.uTime.value = t;

    // Sequential extinguish across torches during Shot 4, reigniting cleanly on Shot 7
    const extRaw = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.torchExtinguish, 0, 1) : 0;
    const seqStart = torchIndex * 0.16;
    const torchOff = THREE.MathUtils.smoothstep(extRaw, seqStart, Math.min(1, seqStart + 0.35));
    const flameAlive = Math.max(0.0, 1.0 - torchOff);

    if (flameGroupRef.current) {
      flameGroupRef.current.visible = flameAlive > 0.03;
      const sy = Math.max(0.05, flameAlive);
      flameGroupRef.current.scale.set(0.55 + flameAlive * 0.45, sy, 0.55 + flameAlive * 0.45);
    }

    if (lightRef.current) {
      const flare = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.torchResponse, 0, 1) : 0;
      lightRef.current.intensity =
        (7.8 +
          flare * 5.2 +
          Math.sin(t * (6.8 + flare * 3.5) + seed * 3.1) * (1.15 + flare * 0.65) +
          Math.cos(t * 11.4 + seed * 1.7) * 0.55) *
        flameAlive;
    }

    if (smokeGroupRef.current) {
      smokeGroupRef.current.children.forEach((child, i) => {
        const m = smokeMeta[i];
        const life = (t * m.speed + m.phase) % 1;
        child.position.set(
          Math.sin(life * 5.2 + seed + i) * 0.12 + life * m.driftX,
          2.68 + life * 1.95,
          Math.cos(life * 4.1 + i) * 0.08 + life * m.driftZ,
        );
        const s = 0.34 + life * 0.92;
        child.scale.set(s, s * 1.15, 1);
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(life * Math.PI) * 0.24;
      });
    }
  });

  const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];

  return (
    <group position={position} scale={scale}>
      {/* Ground contact shadow */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.18, 1.18]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.72} depthWrite={false} />
      </mesh>
      {/* Carved weathered stone octagonal plinth */}
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.32, 0.28, 8]} />
        <meshStandardMaterial
          map={stonePBR.map}
          normalMap={stonePBR.normalMap}
          roughnessMap={stonePBR.roughnessMap}
          color="#72706c"
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>
      {/* Aged patinated bronze shaft */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.046, 0.076, 1.72, 12]} />
        <meshStandardMaterial
          map={metalPBR.map}
          normalMap={metalPBR.normalMap}
          roughnessMap={metalPBR.roughnessMap}
          color="#463a2f"
          roughness={0.48}
          metalness={0.84}
        />
      </mesh>
      {/* Ornate antique brass collar bands */}
      {[0.68, 1.32, 1.82].map((ry) => (
        <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[ry > 1.7 ? 0.2 : 0.078, 0.02, 8, 18]} />
          <meshStandardMaterial color="#b4853b" roughness={0.34} metalness={0.88} />
        </mesh>
      ))}
      {/* Flared forged iron/bronze fire bowl */}
      <mesh position={[0, 1.94, 0]} castShadow>
        <cylinderGeometry args={[0.31, 0.115, 0.3, 14]} />
        <meshStandardMaterial
          map={metalPBR.map}
          normalMap={metalPBR.normalMap}
          roughnessMap={metalPBR.roughnessMap}
          color="#322720"
          roughness={0.54}
          metalness={0.82}
        />
      </mesh>
      {/* Recessed dark charred wood/coal ash bed (NO visible glowing orange ball) */}
      <mesh position={[0, 2.02, 0]}>
        <cylinderGeometry args={[0.25, 0.2, 0.09, 10]} />
        <meshStandardMaterial
          color="#171312"
          roughness={0.96}
          metalness={0.05}
        />
      </mesh>
      {/* Subtle tiny dark charred embers tucked flat inside ash bed */}
      {[-0.08, 0.04, 0.11, -0.02].map((cx, ci) => (
        <mesh
          key={ci}
          position={[cx, 2.065, ((ci % 2) * 2 - 1) * 0.07]}
          rotation={[ci * 0.5, ci * 1.2, 0.2]}
        >
          <boxGeometry args={[0.09, 0.03, 0.055]} />
          <meshStandardMaterial
            color="#26140c"
            emissive="#a83508"
            emissiveIntensity={0.65}
            roughness={0.95}
          />
        </mesh>
      ))}

      {/* Flame volumes scaled/extinguished sequentially during Shot 4 */}
      <group ref={flameGroupRef}>
        {/* Layer 0: Outer rolling orange turbulent flame plumes */}
        {angles.map((ang) => (
          <mesh
            key={`o-${ang}`}
            material={outerFlame}
            position={[0, 2.48, 0]}
            rotation={[0, ang, 0]}
          >
            <planeGeometry args={[0.66, 1.02, 1, 6]} />
          </mesh>
        ))}
        {/* Layer 1: Mid golden-yellow flame volume */}
        {angles.map((ang) => (
          <mesh
            key={`m-${ang}`}
            material={midFlame}
            position={[0, 2.38, 0]}
            rotation={[0, ang + 0.22, 0]}
          >
            <planeGeometry args={[0.46, 0.78, 1, 6]} />
          </mesh>
        ))}
        {/* Layer 2: Hot white-yellow inner core */}
        <mesh material={coreFlame} position={[0, 2.24, 0]} rotation={[0, 0.35, 0]}>
          <planeGeometry args={[0.28, 0.46, 1, 4]} />
        </mesh>
        <mesh material={coreFlame} position={[0, 2.24, 0]} rotation={[0, 1.9, 0]}>
          <planeGeometry args={[0.28, 0.46, 1, 4]} />
        </mesh>

        {/* Subtle heat shimmer hovering above the flames */}
        <mesh material={shimmerMat} position={[0.04, 3.05, 0]}>
          <planeGeometry args={[0.72, 0.95]} />
        </mesh>
      </group>

      {/* Rising translucent smoke plume */}
      <group ref={smokeGroupRef}>
        {smokeMeta.map((_, i) => (
          <mesh key={i} position={[0, 2.8, 0]}>
            <planeGeometry args={[0.95, 0.95]} />
            <meshBasicMaterial
              map={smokeTex}
              color="#7a787e"
              transparent
              opacity={0.18}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {withLight && (
        <pointLight
          ref={lightRef}
          position={[0, 2.52, 0]}
          color="#ff9938"
          intensity={7.8}
          distance={15}
          decay={2}
        />
      )}
    </group>
  );
}

/** Traditional brass oil lamp (diya) with layered warm flame */
function BrassOilLamp({ position, seed }: { position: [number, number, number]; seed: number }) {
  const outerMat = useMemo(() => createFlameMaterial(seed, 0), [seed]);
  const coreMat = useMemo(() => createFlameMaterial(seed + 1.5, 2), [seed]);
  const timeRef = useRef(0);

  useEffect(() => {
    return () => {
      outerMat.dispose();
      coreMat.dispose();
    };
  }, [outerMat, coreMat]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    outerMat.uniforms.uTime.value = timeRef.current;
    coreMat.uniforms.uTime.value = timeRef.current;
  });

  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.13, 0.08, 0.06, 14]} />
        <meshStandardMaterial color="#c49442" roughness={0.3} metalness={0.9} />
      </mesh>
      <mesh material={outerMat} position={[0, 0.16, 0]}>
        <planeGeometry args={[0.16, 0.28, 1, 3]} />
      </mesh>
      <mesh material={outerMat} position={[0, 0.16, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.16, 0.28, 1, 3]} />
      </mesh>
      <mesh material={coreMat} position={[0, 0.11, 0]}>
        <planeGeometry args={[0.09, 0.16, 1, 2]} />
      </mesh>
    </group>
  );
}

function StoneKalashaSculpture({
  position,
  scale = 1,
  stonePBR,
  plinthGeo,
  shadowTex,
}: {
  position: [number, number, number];
  scale?: number;
  stonePBR: ReturnType<typeof getPolyHavenPBR>;
  plinthGeo: THREE.BufferGeometry;
  shadowTex: THREE.CanvasTexture;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.74} depthWrite={false} />
      </mesh>
      <mesh geometry={plinthGeo} position={[0, 0.28, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={stonePBR.map}
          normalMap={stonePBR.normalMap}
          roughnessMap={stonePBR.roughnessMap}
          aoMap={stonePBR.aoMap}
          aoMapIntensity={0.9}
          color="#8d8b86"
          roughness={0.78}
          metalness={0.05}
        />
      </mesh>
      <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.35, 0.62, 16]} />
        <meshStandardMaterial
          map={stonePBR.map}
          normalMap={stonePBR.normalMap}
          roughnessMap={stonePBR.roughnessMap}
          color="#85837d"
          roughness={0.76}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[0, 1.32, 0]} castShadow>
        <sphereGeometry args={[0.3, 18, 12]} />
        <meshStandardMaterial
          map={stonePBR.map}
          normalMap={stonePBR.normalMap}
          roughnessMap={stonePBR.roughnessMap}
          color="#908d86"
          roughness={0.74}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[0, 1.68, 0]} castShadow>
        <coneGeometry args={[0.14, 0.34, 12]} />
        <meshStandardMaterial color="#8f6f3b" roughness={0.38} metalness={0.82} />
      </mesh>
    </group>
  );
}

/** Gnarled hanging banyan/temple roots & mossy vines draped along outer lintels */
function HangingVines({ barkPBR }: { barkPBR: ReturnType<typeof getPolyHavenPBR> }) {
  const groupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  const vineSpecs = useMemo(
    () => [
      { pos: [-4.95, 6.08, 2.3] as [number, number, number], len: 2.35, r: 0.042 },
      { pos: [-4.62, 6.08, 1.2] as [number, number, number], len: 1.85, r: 0.032 },
      { pos: [-5.1, 6.08, 0.1] as [number, number, number], len: 2.75, r: 0.048 },
      { pos: [-2.18, 6.4, -5.68] as [number, number, number], len: 2.15, r: 0.036 },
      { pos: [2.85, 6.4, -5.68] as [number, number, number], len: 2.45, r: 0.038 },
      { pos: [3.48, 6.4, -5.8] as [number, number, number], len: 1.75, r: 0.028 },
    ],
    [],
  );

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    if (!groupRef.current) return;
    groupRef.current.children.forEach((child, i) => {
      child.rotation.z = Math.sin(t * 0.85 + i * 1.1) * 0.035 + 0.015;
      child.rotation.x = Math.cos(t * 0.65 + i * 0.7) * 0.02;
    });
  });

  return (
    <group ref={groupRef} name="hanging_vines">
      {vineSpecs.map((v, i) => (
        <group key={i} position={v.pos}>
          <mesh position={[0, -v.len * 0.5, 0]} castShadow>
            <cylinderGeometry args={[v.r * 0.42, v.r, v.len, 7]} />
            <meshStandardMaterial
              map={barkPBR.map}
              normalMap={barkPBR.normalMap}
              roughnessMap={barkPBR.roughnessMap}
              color="#4f4938"
              roughness={0.94}
            />
          </mesh>
          {[0.3, 0.56, 0.8].map((frac, j) => (
            <mesh
              key={j}
              position={[Math.sin(j * 2 + i) * 0.065, -v.len * frac, Math.cos(j * 3) * 0.05]}
              rotation={[0.3, j * 1.4 + i, 0.45]}
            >
              <planeGeometry args={[0.18, 0.24]} />
              <meshStandardMaterial
                color="#334625"
                roughness={0.86}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function TempleProps({
  maxAnisotropy = 8,
  awakeningRef,
}: {
  maxAnisotropy?: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}) {
  const stonePBR = useMemo(() => getPolyHavenPBR('mossy_sandstone', 1.2, 1.2, maxAnisotropy), [maxAnisotropy]);
  const metalPBR = useMemo(() => getPolyHavenPBR('green_metal_rust', 1.2, 2.0, maxAnisotropy), [maxAnisotropy]);
  const barkPBR = useMemo(() => getPolyHavenPBR('bark_brown_02', 1, 2.2, maxAnisotropy), [maxAnisotropy]);
  const shadowTex = useMemo(() => getContactShadowTexture(), []);
  const smokeTex = useMemo(() => getSmokePuffTexture(), []);
  const kalashaPlinthGeo = useMemo(
    () => ensureAOChannel(new RoundedBoxGeometry(0.86, 0.56, 0.86, 3, 0.045)),
    [],
  );

  useEffect(() => {
    return () => {
      kalashaPlinthGeo.dispose();
    };
  }, [kalashaPlinthGeo]);

  const [px, py, pz] = SCENE_LAYOUT.pedestalPos;

  return (
    <group name="temple_props">
      {/* Flanking ceremonial torches with layered fire plumes & smoke */}
      <CeremonialTorch
        position={[px - 2.35, 0.0, pz - 0.5]}
        seed={1.1}
        torchIndex={0}
        withLight
        shadowTex={shadowTex}
        smokeTex={smokeTex}
        metalPBR={metalPBR}
        stonePBR={stonePBR}
        awakeningRef={awakeningRef}
      />
      <CeremonialTorch
        position={[px + 2.45, 0.0, pz - 0.35]}
        seed={2.7}
        torchIndex={1}
        withLight
        shadowTex={shadowTex}
        smokeTex={smokeTex}
        metalPBR={metalPBR}
        stonePBR={stonePBR}
        awakeningRef={awakeningRef}
      />
      <CeremonialTorch
        position={[-1.35, 0.0, -5.1]}
        seed={4.2}
        torchIndex={2}
        withLight={false}
        scale={0.94}
        shadowTex={shadowTex}
        smokeTex={smokeTex}
        metalPBR={metalPBR}
        stonePBR={stonePBR}
        awakeningRef={awakeningRef}
      />
      <CeremonialTorch
        position={[2.45, 0.0, -5.1]}
        seed={6.8}
        torchIndex={3}
        withLight={false}
        scale={0.94}
        shadowTex={shadowTex}
        smokeTex={smokeTex}
        metalPBR={metalPBR}
        stonePBR={stonePBR}
        awakeningRef={awakeningRef}
      />

      {/* Warm brass oil lamps ringing the sanctum dais */}
      <BrassOilLamp position={[px - 1.15, py, pz + 1.45]} seed={0.8} />
      <BrassOilLamp position={[px + 1.18, py, pz + 1.42]} seed={2.1} />
      <BrassOilLamp position={[px - 1.72, py, pz + 0.15]} seed={3.5} />
      <BrassOilLamp position={[px + 1.72, py, pz + 0.18]} seed={4.9} />
      <BrassOilLamp position={[px - 0.72, 0.28, pz + 2.15]} seed={5.6} />
      <BrassOilLamp position={[px + 0.76, 0.28, pz + 2.15]} seed={6.2} />

      {/* Weathered mossy stone kalasha plinths */}
      <StoneKalashaSculpture
        position={[-2.95, 0, -4.45]}
        scale={0.92}
        stonePBR={stonePBR}
        plinthGeo={kalashaPlinthGeo}
        shadowTex={shadowTex}
      />
      <StoneKalashaSculpture
        position={[3.85, 0, -4.25]}
        scale={0.95}
        stonePBR={stonePBR}
        plinthGeo={kalashaPlinthGeo}
        shadowTex={shadowTex}
      />

      <HangingVines barkPBR={barkPBR} />
    </group>
  );
}
