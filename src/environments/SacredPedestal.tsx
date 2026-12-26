import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import {
  AstraSlotConfig,
  AwakeningState,
  EIGHT_ASTRA_SLOTS,
} from '../config/astraConfig';
import { ensureAOChannel, getPolyHavenPBR } from '../utils/pbrLoader';
import { getAntiqueGoldTextures } from '../utils/textures';
import { createFlameMaterial } from '../shaders/flameShader';

/** Generates an engraved original geometric glyph plaque texture for each elemental Astra slot */
function createAstraGlyphTexture(symbol: AstraSlotConfig['symbol']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#25211d';
  ctx.fillRect(0, 0, 128, 128);

  // Outer carved border diamond
  ctx.strokeStyle = '#6c5a3f';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 108, 108);

  ctx.strokeStyle = '#9c7c48';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();

  switch (symbol) {
    case 'flame': // Agneyastra
      ctx.moveTo(64, 24);
      ctx.quadraticCurveTo(92, 62, 74, 96);
      ctx.quadraticCurveTo(64, 106, 54, 96);
      ctx.quadraticCurveTo(36, 62, 64, 24);
      ctx.moveTo(64, 52);
      ctx.lineTo(64, 92);
      break;
    case 'wave': // Varunastra
      for (const yy of [46, 68, 90]) {
        ctx.moveTo(28, yy);
        ctx.bezierCurveTo(46, yy - 14, 58, yy + 14, 72, yy);
        ctx.bezierCurveTo(84, yy - 12, 92, yy + 8, 100, yy);
      }
      break;
    case 'spiral': // Vayavyastra
      for (let i = 0; i < 42; i++) {
        const a = i * 0.34;
        const r = i * 0.95;
        const x = 64 + Math.cos(a) * r;
        const y = 64 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      break;
    case 'bolt': // Vajrastra
      ctx.moveTo(74, 24);
      ctx.lineTo(44, 62);
      ctx.lineTo(66, 64);
      ctx.lineTo(52, 104);
      ctx.lineTo(86, 56);
      ctx.lineTo(64, 54);
      ctx.closePath();
      break;
    case 'serpent': // Nagastra
      ctx.moveTo(64, 28);
      ctx.bezierCurveTo(30, 42, 98, 58, 42, 76);
      ctx.bezierCurveTo(30, 86, 58, 98, 86, 98);
      break;
    case 'wing': // Garudastra
      ctx.moveTo(26, 84);
      ctx.quadraticCurveTo(48, 32, 98, 36);
      ctx.quadraticCurveTo(72, 62, 58, 94);
      ctx.moveTo(42, 72);
      ctx.quadraticCurveTo(64, 52, 92, 56);
      break;
    case 'trident': // Pashupatastra
      ctx.moveTo(64, 24);
      ctx.lineTo(64, 104);
      ctx.moveTo(40, 34);
      ctx.quadraticCurveTo(40, 62, 64, 62);
      ctx.quadraticCurveTo(88, 62, 88, 34);
      break;
    case 'lotus': // Brahmastra
      ctx.arc(64, 64, 14, 0, Math.PI * 2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18);
        ctx.lineTo(64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38);
      }
      break;
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a carved stone lotus petal for the octagonal altar waist */
function createAltarPetalGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.18, 0);
  shape.quadraticCurveTo(-0.22, 0.24, 0, 0.36);
  shape.quadraticCurveTo(0.22, 0.24, 0.18, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.04);
  geo.computeVertexNormals();
  return ensureAOChannel(geo);
}

/** Tiny brass oil lamp resting directly on the altar's lower octagonal ledge */
function AltarOilLamp({ position, seed }: { position: [number, number, number]; seed: number }) {
  const outer = useMemo(() => createFlameMaterial(seed, 0), [seed]);
  const core = useMemo(() => createFlameMaterial(seed + 1.2, 2), [seed]);
  const timeRef = useRef(0);

  useEffect(() => {
    return () => {
      outer.dispose();
      core.dispose();
    };
  }, [outer, core]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    outer.uniforms.uTime.value = timeRef.current;
    core.uniforms.uTime.value = timeRef.current;
  });

  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.095, 0.06, 0.05, 12]} />
        <meshStandardMaterial color="#b4853b" roughness={0.34} metalness={0.88} />
      </mesh>
      <mesh material={outer} position={[0, 0.125, 0]}>
        <planeGeometry args={[0.12, 0.22, 1, 2]} />
      </mesh>
      <mesh material={outer} position={[0, 0.125, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.12, 0.22, 1, 2]} />
      </mesh>
      <mesh material={core} position={[0, 0.085, 0]}>
        <planeGeometry args={[0.065, 0.12, 1, 2]} />
      </mesh>
    </group>
  );
}

interface SacredPedestalProps {
  maxAnisotropy?: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}

/**
 * Heavy, ancient octagonal Indian stone altar sealing DIVYADHANU.
 * Total height = 1.06m seated at inner dais top y = 0.44m -> top rim y = 1.50m.
 * Features carved Poly Haven sandstone, 8 sculpted lotus petals, embedded sequential
 * gold energy channels, recessed dark central aperture glowing subtly gold,
 * 8 dormant elemental Astra gemstone slots with unique engraved symbols,
 * ceremonial oil lamps, and weathered broken fragments resting at the base.
 */
export function SacredPedestal({ maxAnisotropy = 8, awakeningRef }: SacredPedestalProps) {
  const stonePBR = useMemo(
    () => getPolyHavenPBR('large_sandstone_blocks', 2.4, 1.0, maxAnisotropy),
    [maxAnisotropy],
  );
  const mossyPBR = useMemo(
    () => getPolyHavenPBR('mossy_sandstone', 2.0, 1.2, maxAnisotropy),
    [maxAnisotropy],
  );
  const goldTex = useMemo(() => getAntiqueGoldTextures(maxAnisotropy), [maxAnisotropy]);

  const petalGeo = useMemo(() => createAltarPetalGeo(), []);
  const glyphTextures = useMemo(
    () => EIGHT_ASTRA_SLOTS.map((slot) => createAstraGlyphTexture(slot.symbol)),
    [],
  );

  // Per-channel emissive materials so the 8 octagonal inlays illuminate sequentially
  const inlayMats = useMemo(
    () =>
      EIGHT_ASTRA_SLOTS.map(
        () =>
          new THREE.MeshStandardMaterial({
            color: '#a87d34',
            emissive: '#f5b03d',
            emissiveIntensity: 0.25,
            roughness: 0.3,
            metalness: 0.9,
          }),
      ),
    [],
  );

  const wellLightRef = useRef<THREE.PointLight>(null);
  const wellGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  useEffect(() => {
    return () => {
      petalGeo.dispose();
      glyphTextures.forEach((t) => t.dispose());
      inlayMats.forEach((m) => m.dispose());
    };
  }, [petalGeo, glyphTextures, inlayMats]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const prog = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.pedestalProgress, 0, 1) : 0;
    const glow = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.crystalGlow, 0, 1) : 0;
    const detached = Boolean(awakeningRef?.current.bowDetached);
    void dt;

    for (let i = 0; i < inlayMats.length; i++) {
      const slotStart = i / inlayMats.length;
      const lit = THREE.MathUtils.smoothstep(prog, slotStart * 0.85, slotStart * 0.85 + 0.18);
      inlayMats[i].emissiveIntensity = detached
        ? 0.08 + lit * 0.35
        : 0.2 + lit * 2.15 + glow * 0.45;
    }
    if (wellLightRef.current) {
      wellLightRef.current.intensity = detached ? 0.55 + prog * 0.9 : 2.6 + prog * 4.5 + glow * 6.5;
    }
    if (wellGlowMatRef.current) {
      wellGlowMatRef.current.opacity = detached ? 0.06 + prog * 0.09 : 0.22 + prog * 0.32 + glow * 0.3;
    }
  });

  const [px, py, pz] = SCENE_LAYOUT.pedestalPos;

  return (
    <group name="sacred_pedestal" position={[px, py, pz]}>
      {/* Tier 1: Heavy octagonal stepped foundation base (0.00 -> 0.24) */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.08, 1.24, 0.24, 8]} />
        <meshStandardMaterial
          map={mossyPBR.map}
          normalMap={mossyPBR.normalMap}
          roughnessMap={mossyPBR.roughnessMap}
          color="#76736e"
          roughness={0.84}
          metalness={0.04}
        />
      </mesh>
      <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
        <torusGeometry args={[1.07, 0.022, 6, 8]} />
        <meshStandardMaterial color="#8f6c38" roughness={0.38} metalness={0.86} />
      </mesh>

      {/* Tier 2: Carved sandstone middle octagonal drum with 8 elemental Astra slots (0.24 -> 0.72) */}
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.82, 0.94, 0.48, 8]} />
        <meshStandardMaterial
          map={stonePBR.map}
          normalMap={stonePBR.normalMap}
          roughnessMap={stonePBR.roughnessMap}
          color="#827f7a"
          roughness={0.78}
          metalness={0.05}
        />
      </mesh>

      {/* 8 carved lotus petals hugging the tapered stone waist */}
      {EIGHT_ASTRA_SLOTS.map((slot, i) => {
        const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return (
          <group key={slot.id} rotation={[0, ang, 0]}>
            <mesh
              geometry={petalGeo}
              position={[0, 0.22, 0.89]}
              rotation={[-0.24, 0, 0]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                map={stonePBR.map}
                normalMap={stonePBR.normalMap}
                roughnessMap={stonePBR.roughnessMap}
                color="#8c8882"
                roughness={0.76}
                metalness={0.06}
              />
            </mesh>
          </group>
        );
      })}

      {/* 8 Elemental Astra Gemstone Slots & Sequential Gold Channels on flat octagon faces */}
      {EIGHT_ASTRA_SLOTS.map((slot, i) => {
        const ang = (i / 8) * Math.PI * 2;
        return (
          <group key={`slot-${slot.id}`} rotation={[0, ang, 0]}>
            {/* Ornamental bronze & gold bezel housing */}
            <mesh position={[0, 0.5, 0.805]} rotation={[-0.24, 0, 0]} castShadow>
              <boxGeometry args={[0.29, 0.29, 0.038]} />
              <meshStandardMaterial
                map={goldTex.map}
                normalMap={goldTex.normalMap}
                color="#7c5d2c"
                roughness={0.42}
                metalness={0.86}
              />
            </mesh>
            {/* Engraved unique elemental symbol plaque seated cleanly proud of bezel */}
            <mesh position={[0, 0.525, 0.829]} rotation={[-0.24, 0, 0]}>
              <planeGeometry args={[0.23, 0.23]} />
              <meshStandardMaterial
                map={glyphTextures[i]}
                roughness={0.75}
                metalness={0.22}
              />
            </mesh>
            {/* Dormant dark elemental crystal cabochon set below the glyph */}
            <mesh position={[0, 0.415, 0.86]} rotation={[0.45, Math.PI / 4, 0]}>
              <octahedronGeometry args={[0.044, 0]} />
              <meshPhysicalMaterial
                color={slot.active ? slot.energyColor : slot.dormantColor}
                emissive={slot.active ? slot.energyColor : '#120f0c'}
                emissiveIntensity={slot.active ? 1.8 : 0.08}
                roughness={0.18}
                metalness={0.35}
                clearcoat={0.6}
              />
            </mesh>
            {/* Vertical gold inlay channel rising to the top altar rim (lights sequentially) */}
            <mesh
              position={[0, 0.83, 0.72]}
              rotation={[-0.18, 0, 0]}
              material={inlayMats[i]}
            >
              <boxGeometry args={[0.032, 0.42, 0.022]} />
            </mesh>
          </group>
        );
      })}

      {/* Tier 3: Overhanging carved cornice collar (0.72 -> 0.94) */}
      <mesh position={[0, 0.83, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.76, 0.62, 0.22, 8]} />
        <meshStandardMaterial
          map={stonePBR.map}
          normalMap={stonePBR.normalMap}
          roughnessMap={stonePBR.roughnessMap}
          color="#7d7973"
          roughness={0.76}
          metalness={0.08}
        />
      </mesh>

      {/* Tier 4: Top rim ring leaving a dark recessed central sealing opening (0.94 -> 1.06) */}
      <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]} castShadow receiveShadow>
        <torusGeometry args={[0.56, 0.115, 8, 8]} />
        <meshStandardMaterial
          map={goldTex.map}
          normalMap={goldTex.normalMap}
          roughnessMap={goldTex.roughnessMap}
          color="#8a6834"
          roughness={0.38}
          metalness={0.86}
        />
      </mesh>

      {/* Dark recessed sealing shaft floor */}
      <mesh position={[0, 0.92, 0]}>
        <cylinderGeometry args={[0.45, 0.4, 0.06, 16]} />
        <meshStandardMaterial color="#0e0c0a" roughness={0.95} metalness={0.1} />
      </mesh>

      {/* Golden divine energy emerging upward from the recessed altar opening */}
      <mesh position={[0, 1.04, 0]}>
        <cylinderGeometry args={[0.38, 0.26, 0.28, 20, 1, true]} />
        <meshBasicMaterial
          ref={wellGlowMatRef}
          color="#f4ba4e"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <pointLight
        ref={wellLightRef}
        position={[0, 1.16, 0]}
        color="#ffba4e"
        intensity={2.6}
        distance={5.5}
        decay={2}
      />

      {/* Four small ceremonial brass oil lamps tucked along the lower altar steps */}
      <AltarOilLamp position={[-0.98, 0.24, 0.48]} seed={1.4} />
      <AltarOilLamp position={[0.98, 0.24, 0.48]} seed={2.9} />
      <AltarOilLamp position={[-0.98, 0.24, -0.48]} seed={4.1} />
      <AltarOilLamp position={[0.98, 0.24, -0.48]} seed={5.7} />

      {/* Weathered broken carved stone fragments grounded around the pedestal foot */}
      {[
        { pos: [-1.18, 0.06, 0.88] as [number, number, number], rot: [0.1, 0.5, 0.14] as [number, number, number], s: [0.34, 0.14, 0.22] as [number, number, number] },
        { pos: [1.14, 0.05, 0.96] as [number, number, number], rot: [-0.08, 1.2, 0.06] as [number, number, number], s: [0.28, 0.11, 0.2] as [number, number, number] },
        { pos: [1.26, 0.07, -0.78] as [number, number, number], rot: [0.14, -0.6, 0.1] as [number, number, number], s: [0.38, 0.15, 0.26] as [number, number, number] },
      ].map((f, idx) => (
        <mesh key={idx} position={f.pos} rotation={f.rot} scale={f.s} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.6, 0]} />
          <meshStandardMaterial
            map={mossyPBR.map}
            normalMap={mossyPBR.normalMap}
            roughnessMap={mossyPBR.roughnessMap}
            color="#6f6d68"
            roughness={0.86}
          />
        </mesh>
      ))}
    </group>
  );
}
