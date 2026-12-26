import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ensureAOChannel, getPolyHavenPBR, getSaffronBannerTexture } from '../utils/pbrLoader';
import { AwakeningState } from '../config/astraConfig';
import { useGameStore } from '../stores/gameStore';

interface ForgottenTempleProps {
  maxAnisotropy?: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}

/** Monumental carved sealed stone doorway on the North overlook terrace.
 *  Its engraved seams and lotus medallion illuminate in antique gold after DIVYADHANU is acquired. */
function SealedAncientGate({
  tex,
  bevelBlockGeo,
  awakeningRef,
}: {
  tex: ReturnType<typeof getPolyHavenPBR>;
  bevelBlockGeo: THREE.BufferGeometry;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}) {
  const seamMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sealMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const diamondMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sideSeamMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#a67e38',
        emissive: '#f5b041',
        emissiveIntensity: 0,
        roughness: 0.32,
        metalness: 0.82,
      }),
    [],
  );
  useEffect(() => () => sideSeamMat.dispose(), [sideSeamMat]);
  const gateLightRef = useRef<THREE.PointLight>(null);
  const timeRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const gs = useGameStore.getState();
    const awakeFlag = gs.environmentFlags.sealedGateAwakened ? 1.0 : 0.0;
    const glowRef = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.sealedGateGlow, 0, 1) : 0;
    const active = Math.max(awakeFlag, glowRef);
    const pulse = 0.85 + Math.sin(timeRef.current * 2.1) * 0.15;

    if (seamMatRef.current) {
      seamMatRef.current.emissiveIntensity = active * 2.6 * pulse;
    }
    sideSeamMat.emissiveIntensity = active * 1.45 * pulse;
    if (sealMatRef.current) {
      sealMatRef.current.emissiveIntensity = active * 3.1 * pulse;
    }
    if (diamondMatRef.current) {
      diamondMatRef.current.opacity = active * 0.72 * pulse;
    }
    if (gateLightRef.current) {
      gateLightRef.current.intensity = active * 9.5 * pulse;
    }
  });

  return (
    <group name="sealed_ancient_gate" position={[0.45, -1.31, -21.15]}>
      {/* Flanking massive carved monolith jambs */}
      {[-1.55, 1.55].map((jx, i) => (
        <mesh
          key={`sg_jamb_${i}`}
          geometry={bevelBlockGeo}
          position={[jx, 2.05, 0]}
          scale={[0.72, 4.1, 0.88]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={tex.map}
            normalMap={tex.normalMap}
            roughnessMap={tex.roughnessMap}
            color="#5c5e63"
            roughness={0.78}
          />
        </mesh>
      ))}
      {/* Heavy recessed sealed stone slab */}
      <mesh
        geometry={bevelBlockGeo}
        position={[0, 1.9, -0.14]}
        scale={[2.65, 3.8, 0.56]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={tex.map}
          normalMap={tex.normalMap}
          roughnessMap={tex.roughnessMap}
          color="#4c4e53"
          roughness={0.82}
        />
      </mesh>
      {/* Monumental stepped lintel */}
      <mesh
        geometry={bevelBlockGeo}
        position={[0, 4.28, 0.04]}
        scale={[4.25, 0.72, 1.12]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={tex.map}
          normalMap={tex.normalMap}
          roughnessMap={tex.roughnessMap}
          color="#606266"
          roughness={0.76}
        />
      </mesh>
      <mesh
        geometry={bevelBlockGeo}
        position={[0, 4.82, 0.04]}
        scale={[2.95, 0.44, 0.92]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={tex.map}
          normalMap={tex.normalMap}
          roughnessMap={tex.roughnessMap}
          color="#67686b"
          roughness={0.74}
        />
      </mesh>

      {/* Center vertical & arch golden seam lines */}
      <mesh position={[0, 1.88, 0.16]}>
        <boxGeometry args={[0.065, 3.65, 0.025]} />
        <meshStandardMaterial
          ref={seamMatRef}
          color="#c89b49"
          emissive="#ffbc52"
          emissiveIntensity={0}
          roughness={0.3}
          metalness={0.85}
          toneMapped={false}
        />
      </mesh>
      {[-1.12, 1.12].map((sx, i) => (
        <mesh key={`sg_side_seam_${i}`} position={[sx, 1.88, 0.16]} material={sideSeamMat}>
          <boxGeometry args={[0.04, 3.52, 0.025]} />
        </mesh>
      ))}
      {/* Glowing circular seal medallion in the center of the sealed doors */}
      <mesh position={[0, 2.05, 0.17]} rotation={[0, 0, Math.PI / 4]}>
        <torusGeometry args={[0.52, 0.048, 8, 24]} />
        <meshStandardMaterial
          ref={sealMatRef}
          color="#d9ab54"
          emissive="#ffc966"
          emissiveIntensity={0}
          roughness={0.25}
          metalness={0.9}
          toneMapped={false}
        />
      </mesh>
      {/* Subtle inner lotus diamond */}
      <mesh position={[0, 2.05, 0.18]} rotation={[0, 0, Math.PI / 4]}>
        <ringGeometry args={[0.22, 0.29, 4]} />
        <meshBasicMaterial ref={diamondMatRef} color="#ffe08f" transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>
      <pointLight
        ref={gateLightRef}
        position={[0, 2.1, 1.25]}
        color="#ffbc5c"
        intensity={0}
        distance={14}
        decay={2}
      />
    </group>
  );
}

/** Small warm flickering stone oil lamp for side wings & meditation chamber */
function OilLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Carved saucer base */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.11, 0.16, 8]} />
        <meshStandardMaterial color="#4b4741" roughness={0.78} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.14, 0.08, 12]} />
        <meshStandardMaterial color="#735733" roughness={0.42} metalness={0.72} />
      </mesh>
      {/* Flame core */}
      <mesh position={[0, 0.27, 0]}>
        <coneGeometry args={[0.06, 0.16, 8]} />
        <meshStandardMaterial
          color="#ffd17c"
          emissive="#ff952b"
          emissiveIntensity={2.8}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/** Ancient weathered stone pillar reused across the South gate, West chamber & East viewpoint */
function WingPillar({
  position,
  height = 4.2,
  radius = 0.42,
  tex,
}: {
  position: [number, number, number];
  height?: number;
  radius?: number;
  tex: ReturnType<typeof getPolyHavenPBR>;
}) {
  return (
    <group position={position}>
      {/* Plinth */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[radius * 2.55, 0.5, radius * 2.55]} />
        <meshStandardMaterial
          map={tex.map}
          normalMap={tex.normalMap}
          roughnessMap={tex.roughnessMap}
          color="#72716d"
          roughness={0.74}
        />
      </mesh>
      {/* Shaft */}
      <mesh position={[0, 0.5 + height * 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius * 0.88, radius, height, 8]} />
        <meshStandardMaterial
          map={tex.map}
          normalMap={tex.normalMap}
          roughnessMap={tex.roughnessMap}
          color="#7a7974"
          roughness={0.72}
        />
      </mesh>
      {/* Carved capital */}
      <mesh position={[0, 0.5 + height + 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[radius * 2.45, 0.34, radius * 2.45]} />
        <meshStandardMaterial
          map={tex.map}
          normalMap={tex.normalMap}
          roughnessMap={tex.roughnessMap}
          color="#6d6b66"
          roughness={0.76}
        />
      </mesh>
    </group>
  );
}

/**
 * Expands the core sacred courtyard into a cohesive ~60×60m explorable Himalayan temple complex:
 * - South Entrance Gatehouse & Causeway (z = +9.5 .. +26)
 * - North Lower Cliff Overlook Terrace beneath the rear broken stairs (z = -12.8 .. -21.5, y = -1.31)
 * - West Covered Gallery (with a low crouched lintel arch!) + circular Meditation Chamber (x = -9.8 .. -26)
 * - East Monumental Stairway + Elevated Cliff Overlook Terrace (x = +9.8 .. +25.5, y = +1.68)
 *
 * Uses existing cached Poly Haven 1K PBR sets so visual craft matches the main courtyard seamlessly.
 */
export function ForgottenTemple({ maxAnisotropy = 8, awakeningRef }: ForgottenTempleProps) {
  const cobbleTex = useMemo(() => getPolyHavenPBR('mossy_cobblestone', 4, 4, maxAnisotropy), [maxAnisotropy]);
  const blockTex = useMemo(() => getPolyHavenPBR('large_sandstone_blocks', 2, 1, maxAnisotropy), [maxAnisotropy]);
  const sandstoneTex = useMemo(() => getPolyHavenPBR('mossy_sandstone', 2, 2, maxAnisotropy), [maxAnisotropy]);
  const rockTex = useMemo(() => getPolyHavenPBR('mossy_rock', 3, 2, maxAnisotropy), [maxAnisotropy]);
  const mudTex = useMemo(() => getPolyHavenPBR('brown_mud_leaves_01', 3, 3, maxAnisotropy), [maxAnisotropy]);
  const bannerTex = useMemo(() => getSaffronBannerTexture(), []);

  const bevelBlockGeo = useMemo(() => {
    const g = new RoundedBoxGeometry(1, 1, 1, 2, 0.05);
    ensureAOChannel(g);
    return g;
  }, []);

  useEffect(() => () => bevelBlockGeo.dispose(), [bevelBlockGeo]);

  // Precomputed East stairway steps (7 wide steps rising x: 12.2 -> 17.1, y: 0.0 -> 1.68)
  const eastSteps = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        x: 12.45 + i * 0.72,
        y: (i + 1) * 0.12 - 0.02 + i * 0.12, // bottom fills down cleanly to slab
        h: (i + 1) * 0.24,
        z: 0,
      })),
    [],
  );

  // Meditation Chamber surrounding pillars (6 evenly spaced around r=5.1)
  const chamberPillars = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        return [-19.8 + Math.cos(a) * 5.05, 0, Math.sin(a) * 5.05] as [number, number, number];
      }),
    [],
  );

  return (
    <group name="forgotten_temple_expansion">
      {/* ================================================================= */}
      {/* 1. SOUTH ENTRANCE CAUSEWAY & GRAND TORANA GATEHOUSE (z = +9..+26) */}
      {/* ================================================================= */}
      <group name="south_wing">
        {/* Rocky cliff shoulder supporting South approach */}
        <mesh position={[0.4, -4.6, 18.2]} receiveShadow>
          <boxGeometry args={[18.5, 8.6, 18.5]} />
          <meshStandardMaterial
            map={rockTex.map}
            normalMap={rockTex.normalMap}
            roughnessMap={rockTex.roughnessMap}
            color="#5c5c58"
            roughness={0.88}
          />
        </mesh>

        {/* Main South cobblestone causeway (top strictly at y = 0.0) */}
        <mesh position={[0.4, -0.25, 17.6]} receiveShadow>
          <boxGeometry args={[9.6, 0.5, 17.2]} />
          <meshStandardMaterial
            map={cobbleTex.map}
            normalMap={cobbleTex.normalMap}
            roughnessMap={cobbleTex.roughnessMap}
            aoMap={cobbleTex.aoMap}
            color="#7d807f"
            roughness={0.64}
            metalness={0.05}
          />
        </mesh>

        {/* Flanking earthy garden beds bordering the South causeway */}
        {[-6.2, 7.0].map((fx, i) => (
          <mesh key={`south_bed_${i}`} position={[fx, -0.28, 17.8]} receiveShadow>
            <boxGeometry args={[3.8, 0.5, 15.6]} />
            <meshStandardMaterial
              map={mudTex.map}
              normalMap={mudTex.normalMap}
              roughnessMap={mudTex.roughnessMap}
              color="#5d5345"
              roughness={0.86}
            />
          </mesh>
        ))}

        {/* Low carved parapet walls flanking the South causeway */}
        {[-4.65, 5.45].map((wx, i) => (
          <group key={`south_wall_${i}`}>
            <mesh
              geometry={bevelBlockGeo}
              position={[wx, 0.52, 16.0]}
              scale={[0.72, 1.04, 11.4]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                map={blockTex.map}
                normalMap={blockTex.normalMap}
                roughnessMap={blockTex.roughnessMap}
                color="#70706c"
                roughness={0.76}
              />
            </mesh>
            {/* Coping cap */}
            <mesh
              geometry={bevelBlockGeo}
              position={[wx, 1.08, 16.0]}
              scale={[0.92, 0.16, 11.6]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                map={sandstoneTex.map}
                normalMap={sandstoneTex.normalMap}
                roughnessMap={sandstoneTex.roughnessMap}
                color="#7c7972"
                roughness={0.72}
              />
            </mesh>
          </group>
        ))}

        {/* Grand South Torana Entrance Gate at z = +21.5 */}
        <WingPillar position={[-3.35, 0, 21.5]} height={4.8} radius={0.5} tex={blockTex} />
        <WingPillar position={[4.15, 0, 21.5]} height={4.8} radius={0.5} tex={blockTex} />
        {/* Monumental Torana crossbeam lintel */}
        <mesh
          geometry={bevelBlockGeo}
          position={[0.4, 5.65, 21.5]}
          scale={[9.8, 0.85, 1.25]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={sandstoneTex.map}
            normalMap={sandstoneTex.normalMap}
            roughnessMap={sandstoneTex.roughnessMap}
            color="#757169"
            roughness={0.74}
          />
        </mesh>
        {/* Upper stepped Torana crown */}
        <mesh
          geometry={bevelBlockGeo}
          position={[0.4, 6.28, 21.5]}
          scale={[7.2, 0.45, 0.96]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#6f6a61"
            roughness={0.76}
          />
        </mesh>
        {/* Rear closing barrier wall behind South Torana so players stay on temple grounds */}
        <mesh
          geometry={bevelBlockGeo}
          position={[0.4, 0.68, 25.4]}
          scale={[14.5, 1.36, 0.95]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#676763"
            roughness={0.78}
          />
        </mesh>
        {/* Torn saffron banners framing the South entrance */}
        {[-2.4, 3.2].map((bx, i) => (
          <mesh key={`s_banner_${i}`} position={[bx, 4.35, 20.92]} rotation={[0.04, 0, 0]}>
            <planeGeometry args={[0.72, 1.85]} />
            <meshStandardMaterial
              map={bannerTex}
              alphaTest={0.35}
              side={THREE.DoubleSide}
              roughness={0.86}
            />
          </mesh>
        ))}

        {/* Warm oil lamps guiding Veer northward along the entrance axis */}
        <OilLamp position={[-2.2, 0, 12.2]} />
        <OilLamp position={[3.0, 0, 12.2]} />
        <OilLamp position={[-2.5, 0, 17.8]} />
        <OilLamp position={[3.3, 0, 17.8]} />
        <pointLight position={[0.4, 2.6, 15.5]} color="#ffab58" intensity={5.2} distance={14} decay={2} />
      </group>

      {/* ================================================================= */}
      {/* 2. NORTH LOWER CLIFF OVERLOOK TERRACE (z = -12.8 .. -21.5)        */}
      {/* ================================================================= */}
      <group name="north_overlook_wing">
        {/* Cliff foundation under lower terrace */}
        <mesh position={[0.45, -6.1, -17.4]} receiveShadow>
          <boxGeometry args={[17.5, 9.6, 10.5]} />
          <meshStandardMaterial
            map={rockTex.map}
            normalMap={rockTex.normalMap}
            roughnessMap={rockTex.roughnessMap}
            color="#585a5c"
            roughness={0.9}
          />
        </mesh>

        {/* Terrace slab (top strictly at y = -1.31 matching bottom step of rear stairs) */}
        <mesh position={[0.45, -1.56, -17.2]} receiveShadow>
          <boxGeometry args={[14.2, 0.5, 8.8]} />
          <meshStandardMaterial
            map={cobbleTex.map}
            normalMap={cobbleTex.normalMap}
            roughnessMap={cobbleTex.roughnessMap}
            color="#73787d"
            roughness={0.62}
          />
        </mesh>

        {/* North edge vedika stone parapet railing */}
        <mesh
          geometry={bevelBlockGeo}
          position={[0.45, -0.78, -21.25]}
          scale={[14.0, 1.06, 0.68]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#686a6d"
            roughness={0.76}
          />
        </mesh>
        {[-6.25, 7.15].map((wx, i) => (
          <mesh
            key={`n_side_rail_${i}`}
            geometry={bevelBlockGeo}
            position={[wx, -0.78, -17.2]}
            scale={[0.68, 1.06, 8.6]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color="#686a6d"
              roughness={0.76}
            />
          </mesh>
        ))}

        {/* Small offering altar overlooking the Himalayan pass */}
        <mesh geometry={bevelBlockGeo} position={[0.45, -0.86, -19.8]} scale={[1.8, 0.9, 1.1]} castShadow receiveShadow>
          <meshStandardMaterial
            map={sandstoneTex.map}
            normalMap={sandstoneTex.normalMap}
            roughnessMap={sandstoneTex.roughnessMap}
            color="#777674"
            roughness={0.72}
          />
        </mesh>
        <OilLamp position={[-0.2, -0.41, -19.8]} />
        <OilLamp position={[1.1, -0.41, -19.8]} />
        <OilLamp position={[-5.1, -1.31, -19.6]} />
        <OilLamp position={[6.0, -1.31, -19.6]} />

        {/* Awakened Sealed Ancient Stone Doorway behind the North offering altar */}
        <SealedAncientGate
          tex={blockTex}
          bevelBlockGeo={bevelBlockGeo}
          awakeningRef={awakeningRef}
        />
      </group>

      {/* ================================================================= */}
      {/* 3. WEST COVERED GALLERY & MEDITATION CHAMBER (x = -9.8 .. -26)    */}
      {/* ================================================================= */}
      <group name="west_meditation_wing">
        {/* Cliff foundation under West gallery & chamber */}
        <mesh position={[-18.0, -4.5, 0]} receiveShadow>
          <boxGeometry args={[18.8, 8.4, 15.2]} />
          <meshStandardMaterial
            map={rockTex.map}
            normalMap={rockTex.normalMap}
            roughnessMap={rockTex.roughnessMap}
            color="#5a5a56"
            roughness={0.88}
          />
        </mesh>

        {/* Gallery corridor floor (top at y = 0.0) */}
        <mesh position={[-12.6, -0.25, 0]} receiveShadow>
          <boxGeometry args={[6.4, 0.5, 5.2]} />
          <meshStandardMaterial
            map={cobbleTex.map}
            normalMap={cobbleTex.normalMap}
            roughnessMap={cobbleTex.roughnessMap}
            color="#797b7a"
            roughness={0.64}
          />
        </mesh>

        {/* Side gallery walls */}
        {[-2.85, 2.85].map((wz, i) => (
          <mesh
            key={`wg_wall_${i}`}
            geometry={bevelBlockGeo}
            position={[-12.6, 1.35, wz]}
            scale={[5.6, 2.7, 0.68]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color="#6d6c68"
              roughness={0.78}
            />
          </mesh>
        ))}

        {/* Low fallen stone lintel arch across the West Gallery (tests crouch & headroom check!) */}
        {/* Underside sits at y = 1.50m — standing Veer (1.82m) must crouch (1.18m) to pass beneath */}
        <mesh
          geometry={bevelBlockGeo}
          position={[-12.6, 1.98, 0]}
          scale={[1.55, 0.96, 5.8]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={sandstoneTex.map}
            normalMap={sandstoneTex.normalMap}
            roughnessMap={sandstoneTex.roughnessMap}
            color="#6f6a61"
            roughness={0.78}
          />
        </mesh>

        {/* Circular Meditation Chamber floor */}
        <mesh position={[-19.8, -0.25, 0]} receiveShadow>
          <cylinderGeometry args={[6.4, 6.8, 0.5, 32]} />
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#7b7a75"
            roughness={0.6}
          />
        </mesh>
        {/* Inlaid golden meditation ring */}
        <mesh position={[-19.8, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.15, 2.34, 48]} />
          <meshStandardMaterial color="#b98a42" roughness={0.34} metalness={0.85} />
        </mesh>
        {/* Central carved meditation dais */}
        <mesh position={[-19.8, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.3, 1.48, 0.28, 12]} />
          <meshStandardMaterial
            map={sandstoneTex.map}
            normalMap={sandstoneTex.normalMap}
            roughnessMap={sandstoneTex.roughnessMap}
            color="#85817a"
            roughness={0.62}
          />
        </mesh>

        {/* Surrounding weathered pillars & curved low boundary wall */}
        {chamberPillars.map((p, i) => (
          <WingPillar key={`mc_p_${i}`} position={p} height={3.6} radius={0.36} tex={blockTex} />
        ))}
        {/* Partial ring parapet walls leaving the East corridor entry open */}
        {[0.55, 1.15, 1.75, 2.35, 2.95, 3.55, 4.15, 4.75, 5.35].map((a, i) => {
          const cx = -19.8 + Math.cos(a) * 6.05;
          const cz = Math.sin(a) * 6.05;
          return (
            <mesh
              key={`mc_wall_${i}`}
              geometry={bevelBlockGeo}
              position={[cx, 0.72, cz]}
              rotation={[0, -a + Math.PI / 2, 0]}
              scale={[3.8, 1.44, 0.65]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                map={blockTex.map}
                normalMap={blockTex.normalMap}
                roughnessMap={blockTex.roughnessMap}
                color="#676762"
                roughness={0.78}
              />
            </mesh>
          );
        })}

        <OilLamp position={[-19.8, 0.28, 0]} />
        <OilLamp position={[-16.4, 0, -2.0]} />
        <OilLamp position={[-16.4, 0, 2.0]} />
        <OilLamp position={[-10.8, 0, -1.75]} />
        <OilLamp position={[-10.8, 0, 1.75]} />
        <pointLight position={[-19.8, 2.1, 0]} color="#ffaf5e" intensity={7.5} distance={15} decay={2} />
      </group>

      {/* ================================================================= */}
      {/* 4. EAST STAIRWAY & ELEVATED CLIFF VIEWPOINT (x = +9.8 .. +25.5)   */}
      {/* ================================================================= */}
      <group name="east_viewpoint_wing">
        {/* Cliff massif beneath East stairs & viewpoint */}
        <mesh position={[18.2, -3.7, 0]} receiveShadow>
          <boxGeometry args={[17.8, 10.2, 14.5]} />
          <meshStandardMaterial
            map={rockTex.map}
            normalMap={rockTex.normalMap}
            roughnessMap={rockTex.roughnessMap}
            color="#5c5b58"
            roughness={0.88}
          />
        </mesh>

        {/* East lower landing (y = 0.0) */}
        <mesh position={[11.2, -0.25, 0]} receiveShadow>
          <boxGeometry args={[3.6, 0.5, 5.2]} />
          <meshStandardMaterial
            map={cobbleTex.map}
            normalMap={cobbleTex.normalMap}
            roughnessMap={cobbleTex.roughnessMap}
            color="#7b7d7c"
            roughness={0.62}
          />
        </mesh>

        {/* Ascending monumental East stairway (7 steps rising 0.0 -> 1.68m) */}
        {eastSteps.map((s, i) => (
          <mesh
            key={`east_step_${i}`}
            position={[s.x, s.h * 0.5, s.z]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.78, s.h, 4.4]} />
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color={i % 2 === 0 ? '#797772' : '#71706b'}
              roughness={0.68}
            />
          </mesh>
        ))}

        {/* Flanking stair cheek walls */}
        {[-2.48, 2.48].map((wz, i) => (
          <mesh
            key={`east_cheek_${i}`}
            geometry={bevelBlockGeo}
            position={[14.7, 1.15, wz]}
            rotation={[0, 0, 0.31]}
            scale={[5.8, 0.8, 0.56]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={sandstoneTex.map}
              normalMap={sandstoneTex.normalMap}
              roughnessMap={sandstoneTex.roughnessMap}
              color="#6d6b66"
              roughness={0.76}
            />
          </mesh>
        ))}

        {/* Elevated East Cliff Overlook Terrace (top strictly at y = +1.68m) */}
        <mesh position={[21.4, 1.43, 0]} receiveShadow>
          <boxGeometry args={[8.6, 0.5, 11.4]} />
          <meshStandardMaterial
            map={cobbleTex.map}
            normalMap={cobbleTex.normalMap}
            roughnessMap={cobbleTex.roughnessMap}
            color="#80827f"
            roughness={0.6}
          />
        </mesh>

        {/* Vedika parapet railing around elevated viewpoint */}
        <mesh
          geometry={bevelBlockGeo}
          position={[25.35, 2.22, 0]}
          scale={[0.68, 1.08, 11.4]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#6e6d68"
            roughness={0.74}
          />
        </mesh>
        {[-5.35, 5.35].map((wz, i) => (
          <mesh
            key={`ev_rail_${i}`}
            geometry={bevelBlockGeo}
            position={[21.4, 2.22, wz]}
            scale={[8.6, 1.08, 0.68]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color="#6e6d68"
              roughness={0.74}
            />
          </mesh>
        ))}

        {/* Corner lookout pillars & prayer bell plinth on elevated viewpoint */}
        <WingPillar position={[24.6, 1.68, -4.6]} height={3.5} radius={0.34} tex={blockTex} />
        <WingPillar position={[24.6, 1.68, 4.6]} height={3.5} radius={0.34} tex={blockTex} />
        <OilLamp position={[23.6, 1.68, -2.4]} />
        <OilLamp position={[23.6, 1.68, 2.4]} />
        <OilLamp position={[18.2, 1.68, -2.2]} />
        <OilLamp position={[18.2, 1.68, 2.2]} />
        <pointLight position={[22.8, 3.2, 0]} color="#ffc178" intensity={4.8} distance={14} decay={2} />
      </group>

      {/* ================================================================= */}
      {/* 5. PHASE 2.1 TRAVERSAL TEST OBSTACLES (Vault + Ledge Climb)       */}
      {/* ================================================================= */}
      <group name="traversal_obstacles">
        {/* Vaultable low broken stone wall #1 (0.76m tall, open both sides) */}
        <mesh
          geometry={bevelBlockGeo}
          position={[2.65, 0.38, 8.6]}
          scale={[2.6, 0.76, 0.56]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={sandstoneTex.map}
            normalMap={sandstoneTex.normalMap}
            roughnessMap={sandstoneTex.roughnessMap}
            color="#7a766d"
            roughness={0.74}
          />
        </mesh>

        {/* Vaultable fallen carved stone pillar #2 (0.82m tall, clear landing) */}
        <mesh
          position={[-2.75, 0.41, 7.6]}
          rotation={[0, 0.08, Math.PI / 2]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.41, 0.41, 2.4, 12]} />
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#767570"
            roughness={0.72}
          />
        </mesh>

        {/* Climbable Elevated Temple Platform (1.55m tall, wide safe top surface) */}
        <group position={[-6.8, 0, 4.6]}>
          <mesh
            geometry={bevelBlockGeo}
            position={[0, 0.775, 0]}
            scale={[3.8, 1.55, 3.2]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color="#78756c"
              roughness={0.72}
            />
          </mesh>
          {/* Decorative top rim lip signaling climbable ledge */}
          <mesh
            geometry={bevelBlockGeo}
            position={[0, 1.53, 0]}
            scale={[3.92, 0.14, 3.32]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={sandstoneTex.map}
              normalMap={sandstoneTex.normalMap}
              roughnessMap={sandstoneTex.roughnessMap}
              color="#8b8373"
              roughness={0.68}
            />
          </mesh>
          <OilLamp position={[1.15, 1.6, 1.0]} />
          <OilLamp position={[-1.15, 1.6, -1.0]} />
        </group>
      </group>
    </group>
  );
}
