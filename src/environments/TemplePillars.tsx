import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ensureAOChannel, getPolyHavenPBR, getSaffronBannerTexture, LoadedPBRSet } from '../utils/pbrLoader';
import { getContactShadowTexture } from '../utils/textures';
import { AwakeningState } from '../config/astraConfig';

interface PillarGeometries {
  flutedShaft: THREE.BufferGeometry;
  lotusCapital: THREE.BufferGeometry;
  lotusBase: THREE.BufferGeometry;
  plinthBox: THREE.BufferGeometry;
  waistBox: THREE.BufferGeometry;
  abacusBox: THREE.BufferGeometry;
  corbelLong: THREE.BufferGeometry;
  corbelCross: THREE.BufferGeometry;
  bellGeo: THREE.BufferGeometry;
}

function createFlutedShaftGeometry(height = 1, flutes = 16, baseR = 0.43, topR = 0.37): THREE.BufferGeometry {
  const radSegs = flutes * 4;
  const geo = new THREE.CylinderGeometry(topR, baseR, height, radSegs, 8, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.05) continue;
    const ang = Math.atan2(z, x);
    const fluteWave = Math.cos(ang * flutes);
    const groove = Math.pow(Math.max(0, fluteWave), 1.4) * 0.032;
    const yNorm = y / height + 0.5;
    const entasis = Math.sin(yNorm * Math.PI) * 0.018;
    const bandMask = Math.min(1, Math.min(yNorm / 0.12, (1 - yNorm) / 0.12));
    // Subtle weathering erosion chip along edges
    const chip = (Math.sin(ang * 7 + y * 5) * 0.008) * bandMask;
    const newR = r - groove * bandMask + entasis + chip;
    const scale = newR / r;
    pos.setX(i, x * scale);
    pos.setZ(i, z * scale);
  }
  geo.computeVertexNormals();
  return ensureAOChannel(geo);
}

function createLotusCapitalGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.41, 0.06),
    new THREE.Vector2(0.38, 0.12),
    new THREE.Vector2(0.49, 0.2),
    new THREE.Vector2(0.56, 0.28),
    new THREE.Vector2(0.52, 0.36),
    new THREE.Vector2(0.58, 0.42),
    new THREE.Vector2(0.0, 0.42),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return ensureAOChannel(geo);
}

function createLotusBaseGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.6, 0.0),
    new THREE.Vector2(0.62, 0.08),
    new THREE.Vector2(0.53, 0.16),
    new THREE.Vector2(0.56, 0.24),
    new THREE.Vector2(0.45, 0.34),
    new THREE.Vector2(0.0, 0.34),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  return ensureAOChannel(geo);
}

function createTempleBellGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.32),
    new THREE.Vector2(0.06, 0.3),
    new THREE.Vector2(0.09, 0.24),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.16, 0.04),
    new THREE.Vector2(0.2, 0.0),
    new THREE.Vector2(0.175, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

/** Organic vine/root wrapping spirally around a sandstone column */
function WrappingVine({
  radius,
  height,
  turns,
  barkTex,
  seed,
}: {
  radius: number;
  height: number;
  turns: number;
  barkTex: LoadedPBRSet;
  seed: number;
}) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = t * Math.PI * 2 * turns + seed;
      const r = radius + Math.sin(t * 9 + seed) * 0.025;
      pts.push(new THREE.Vector3(Math.cos(ang) * r, 0.35 + t * height, Math.sin(ang) * r));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.032, 6, false);
  }, [radius, height, turns, seed]);

  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial
        map={barkTex.map}
        normalMap={barkTex.normalMap}
        roughnessMap={barkTex.roughnessMap}
        color="#3b3629"
        roughness={0.92}
      />
    </mesh>
  );
}

/** Hanging ancient patinated brass temple bell swaying gently in the Himalayan wind */
function HangingBell({
  position,
  chainLen,
  bellGeo,
  metalTex,
  seed,
  awakeningRef,
}: {
  position: [number, number, number];
  chainLen: number;
  bellGeo: THREE.BufferGeometry;
  metalTex: LoadedPBRSet;
  seed: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}) {
  const pivotRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const swing = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.bellSwing, 0, 1) : 0;
    const wind = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.postWindBoost, 0, 1) : 0;
    timeRef.current += dt * (1 + swing * 1.9 + wind * 0.35);
    if (pivotRef.current) {
      const ampZ = 0.045 + swing * 0.28 + wind * 0.04;
      const ampX = 0.025 + swing * 0.14 + wind * 0.02;
      pivotRef.current.rotation.z = Math.sin(timeRef.current * 0.9 + seed) * ampZ;
      pivotRef.current.rotation.x = Math.cos(timeRef.current * 0.7 + seed * 1.4) * ampX;
    }
  });

  return (
    <group ref={pivotRef} position={position}>
      <mesh position={[0, -chainLen * 0.5, 0]}>
        <cylinderGeometry args={[0.012, 0.012, chainLen, 6]} />
        <meshStandardMaterial color="#3a3328" metalness={0.78} roughness={0.55} />
      </mesh>
      <mesh geometry={bellGeo} position={[0, -chainLen - 0.3, 0]} castShadow>
        <meshStandardMaterial
          map={metalTex.map}
          normalMap={metalTex.normalMap}
          roughnessMap={metalTex.roughnessMap}
          color="#a38248"
          metalness={0.82}
          roughness={0.48}
        />
      </mesh>
    </group>
  );
}

/** Torn ancient saffron temple banner fluttering continuously in the mountain breeze */
function SaffronFlag({
  position,
  scale = 1,
  seed,
  bannerTex,
  awakeningRef,
}: {
  position: [number, number, number];
  scale?: number;
  seed: number;
  bannerTex: THREE.CanvasTexture;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}) {
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: bannerTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.04,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uSeed = { value: seed };
      m.userData.shader = shader;
      shader.vertexShader = 'uniform float uTime;\nuniform float uSeed;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float pin = clamp((0.75 - position.y) / 1.5, 0.0, 1.0);
        float amp = pin * pow(max(pin, 0.0001), 0.55);
        transformed.z += (sin(uTime * 3.1 + position.y * 4.5 + uSeed) * 0.14 + cos(uTime * 5.2 + position.x * 5.0 + uSeed) * 0.05) * amp;
        transformed.x += sin(uTime * 2.2 + position.y * 3.2 + uSeed) * 0.06 * amp;
        `,
      );
    };
    return m;
  }, [bannerTex, seed]);

  const timeRef = useRef(0);
  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const wind = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.postWindBoost, 0, 1) : 0;
    const swing = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.bellSwing, 0, 1) : 0;
    timeRef.current += dt * (1 + wind * 0.65 + swing * 0.85);
    if (mat.userData.shader) mat.userData.shader.uniforms.uTime.value = timeRef.current;
  });

  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 1.85, 6]} />
        <meshStandardMaterial color="#3c2f24" roughness={0.85} />
      </mesh>
      <mesh position={[0.42, 0.88, 0]} material={mat} castShadow>
        <planeGeometry args={[0.85, 1.5, 8, 12]} />
      </mesh>
    </group>
  );
}

/** Sculpted weathered stone elephant guarding temple gateway flanks */
function WeatheredElephantStatue({
  position,
  rotationY,
  rockTex,
  shadowTex,
  scale = 1,
}: {
  position: [number, number, number];
  rotationY: number;
  rockTex: LoadedPBRSet;
  shadowTex: THREE.CanvasTexture;
  scale?: number;
}) {
  const matProps = {
    map: rockTex.map,
    normalMap: rockTex.normalMap,
    roughnessMap: rockTex.roughnessMap,
    color: '#7a7b77',
    roughness: 0.78,
    metalness: 0.04,
  };
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.1, 2.7]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.78} depthWrite={false} />
      </mesh>
      {/* Plinth */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.25, 0.5, 2.05]} />
        <meshStandardMaterial {...matProps} color="#686a66" />
      </mesh>
      {/* Body */}
      <mesh position={[0, 1.05, -0.05]} scale={[1.05, 0.86, 1.35]} castShadow receiveShadow>
        <sphereGeometry args={[0.56, 14, 10]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      {/* Legs */}
      {[[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.52], [0.3, -0.52]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.68, lz]} castShadow receiveShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.48, 8]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      ))}
      {/* Head & ears */}
      <mesh position={[0, 1.38, 0.58]} scale={[1.0, 0.96, 1.05]} castShadow receiveShadow>
        <sphereGeometry args={[0.36, 12, 10]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.34, 1.34, 0.48]} scale={[0.28, 1.05, 0.8]} rotation={[0, s * -0.45, 0]} castShadow>
          <sphereGeometry args={[0.28, 10, 8]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      ))}
      {/* Curved trunk & tusks */}
      <mesh position={[0, 1.08, 0.9]} rotation={[0.42, 0, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.06, 0.68, 8]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      {[-0.14, 0.14].map((tx, i) => (
        <mesh key={i} position={[tx, 1.15, 0.92]} rotation={[1.05, 0, i === 0 ? 0.18 : -0.18]} castShadow>
          <coneGeometry args={[0.04, 0.34, 6]} />
          <meshStandardMaterial color="#b4aa96" roughness={0.65} />
        </mesh>
      ))}
    </group>
  );
}

/** Broken colossal stone guardian torso/shrine statue silhouette */
function BrokenGuardianSculpture({
  position,
  rotationY,
  rockTex,
  shadowTex,
  scale = 1,
}: {
  position: [number, number, number];
  rotationY: number;
  rockTex: LoadedPBRSet;
  shadowTex: THREE.CanvasTexture;
  scale?: number;
}) {
  const matProps = {
    map: rockTex.map,
    normalMap: rockTex.normalMap,
    roughnessMap: rockTex.roughnessMap,
    color: '#737470',
    roughness: 0.8,
  };
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, 2.2]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.78} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.92, 0.7, 8]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      {/* Draped lower legs/lotus throne */}
      <mesh position={[0, 1.05, 0]} scale={[1.1, 0.75, 0.85]} castShadow receiveShadow>
        <sphereGeometry args={[0.62, 12, 10]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      {/* Eroded broad chest (broken left shoulder) */}
      <mesh position={[0.04, 1.82, 0]} rotation={[0.06, 0, -0.08]} scale={[1.18, 1.15, 0.74]} castShadow receiveShadow>
        <sphereGeometry args={[0.48, 12, 10]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      {/* Crowned weathered head */}
      <mesh position={[0.06, 2.52, 0.04]} rotation={[0.1, -0.15, -0.06]} castShadow receiveShadow>
        <sphereGeometry args={[0.26, 12, 10]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
      <mesh position={[0.07, 2.92, 0.03]} rotation={[0.1, 0, -0.06]} castShadow>
        <coneGeometry args={[0.2, 0.45, 7]} />
        <meshStandardMaterial {...matProps} color="#85837d" />
      </mesh>
    </group>
  );
}

/** Distant soaring Nagara temple tower (shikhara) adding massive temple complex depth */
function DistantShikharaTower({
  position,
  scale = 1,
  blockTex,
}: {
  position: [number, number, number];
  scale?: number;
  blockTex: LoadedPBRSet;
}) {
  return (
    <group position={position} scale={scale}>
      {[0, 1, 2, 3, 4, 5, 6].map((tier) => {
        const w = 5.4 - tier * 0.62;
        const h = 1.65 - tier * 0.08;
        return (
          <mesh key={tier} position={[0, tier * 1.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h, w]} />
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color="#636870"
              roughness={0.86}
            />
          </mesh>
        );
      })}
      {/* Iconic ribbed amalaka stone disc & kalasha finial */}
      <mesh position={[0, 10.6, 0]}>
        <cylinderGeometry args={[1.05, 1.18, 0.55, 16]} />
        <meshStandardMaterial color="#585d66" roughness={0.88} />
      </mesh>
      <mesh position={[0, 11.4, 0]}>
        <coneGeometry args={[0.42, 1.35, 10]} />
        <meshStandardMaterial color="#706244" roughness={0.62} metalness={0.5} />
      </mesh>
    </group>
  );
}

function CarvedPillar({
  position,
  height = 5.6,
  broken = false,
  scale = 1,
  rotationY = 0,
  withVine = false,
  stoneTex,
  blockTex,
  barkTex,
  shadowTex,
  geos,
}: {
  position: [number, number, number];
  height?: number;
  broken?: boolean;
  scale?: number;
  rotationY?: number;
  withVine?: boolean;
  stoneTex: LoadedPBRSet;
  blockTex: LoadedPBRSet;
  barkTex: LoadedPBRSet;
  shadowTex: THREE.CanvasTexture;
  geos: PillarGeometries;
}) {
  const effectiveHeight = broken ? height * 0.56 : height;
  const shaftH = Math.max(1.4, effectiveHeight - 1.9);

  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.5, 2.5]} />
        <meshBasicMaterial map={shadowTex} transparent opacity={0.78} depthWrite={false} />
      </mesh>

      {/* Beveled stepped dark mossy sandstone plinth */}
      <mesh geometry={geos.plinthBox} position={[0, 0.2, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={blockTex.map}
          normalMap={blockTex.normalMap}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughnessMap={blockTex.roughnessMap}
          aoMap={blockTex.aoMap}
          aoMapIntensity={0.9}
          color="#727470"
          roughness={0.72}
          envMapIntensity={1.15}
        />
      </mesh>

      <mesh geometry={geos.waistBox} position={[0, 0.56, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={stoneTex.map}
          normalMap={stoneTex.normalMap}
          roughnessMap={stoneTex.roughnessMap}
          aoMap={stoneTex.aoMap}
          aoMapIntensity={0.9}
          color="#7f807c"
          roughness={0.7}
        />
      </mesh>

      <mesh geometry={geos.lotusBase} position={[0, 0.72, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={stoneTex.map}
          normalMap={stoneTex.normalMap}
          roughnessMap={stoneTex.roughnessMap}
          aoMap={stoneTex.aoMap}
          color="#888782"
          roughness={0.68}
        />
      </mesh>

      <mesh
        geometry={geos.flutedShaft}
        position={[0, 1.04 + shaftH * 0.5, 0]}
        scale={[1, shaftH, 1]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={stoneTex.map}
          normalMap={stoneTex.normalMap}
          normalScale={new THREE.Vector2(1.2, 1.2)}
          roughnessMap={stoneTex.roughnessMap}
          aoMap={stoneTex.aoMap}
          aoMapIntensity={0.95}
          color="#908f89"
          roughness={0.68}
          envMapIntensity={1.18}
        />
      </mesh>

      {withVine && <WrappingVine radius={0.435} height={shaftH * 0.92} turns={1.4} barkTex={barkTex} seed={position[0] + position[2]} />}

      {shaftH > 2.2 && (
        <>
          <mesh position={[0, 1.04 + shaftH * 0.54, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.46, 0.46, 0.48, 16]} />
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color="#95918a"
              roughness={0.66}
            />
          </mesh>
          <mesh position={[0, 1.04 + shaftH * 0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.435, 0.025, 8, 24]} />
            <meshStandardMaterial color="#8d6f3d" roughness={0.38} metalness={0.82} />
          </mesh>
        </>
      )}

      {broken ? (
        <group position={[0, 1.04 + shaftH, 0]}>
          <mesh position={[0.05, 0.14, -0.05]} rotation={[0.2, 0.45, -0.24]} castShadow>
            <dodecahedronGeometry args={[0.35, 1]} />
            <meshStandardMaterial map={stoneTex.map} normalMap={stoneTex.normalMap} color="#6b6b67" roughness={0.84} />
          </mesh>
        </group>
      ) : (
        <group position={[0, 1.04 + shaftH, 0]}>
          <mesh geometry={geos.lotusCapital} castShadow receiveShadow>
            <meshStandardMaterial
              map={stoneTex.map}
              normalMap={stoneTex.normalMap}
              roughnessMap={stoneTex.roughnessMap}
              color="#96948e"
              roughness={0.68}
            />
          </mesh>
          <mesh geometry={geos.abacusBox} position={[0, 0.49, 0]} castShadow receiveShadow>
            <meshStandardMaterial
              map={blockTex.map}
              normalMap={blockTex.normalMap}
              roughnessMap={blockTex.roughnessMap}
              color="#7a7975"
              roughness={0.72}
            />
          </mesh>
          <mesh geometry={geos.corbelLong} position={[0, 0.67, 0]} castShadow receiveShadow>
            <meshStandardMaterial map={stoneTex.map} normalMap={stoneTex.normalMap} color="#8a8882" roughness={0.7} />
          </mesh>
          <mesh geometry={geos.corbelCross} position={[0, 0.67, 0]} castShadow receiveShadow>
            <meshStandardMaterial map={stoneTex.map} normalMap={stoneTex.normalMap} color="#8a8882" roughness={0.7} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function TemplePillars({
  maxAnisotropy = 8,
  awakeningRef,
}: {
  maxAnisotropy?: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}) {
  const stoneTex = useMemo(() => getPolyHavenPBR('mossy_sandstone', 1, 2, maxAnisotropy), [maxAnisotropy]);
  const blockTex = useMemo(() => getPolyHavenPBR('large_sandstone_blocks', 2, 1, maxAnisotropy), [maxAnisotropy]);
  const ruinTex = useMemo(() => getPolyHavenPBR('medieval_blocks_02', 2, 1, maxAnisotropy), [maxAnisotropy]);
  const rockTex = useMemo(() => getPolyHavenPBR('mossy_rock', 1, 1, maxAnisotropy), [maxAnisotropy]);
  const barkTex = useMemo(() => getPolyHavenPBR('bark_brown_02', 1, 3, maxAnisotropy), [maxAnisotropy]);
  const metalTex = useMemo(() => getPolyHavenPBR('green_metal_rust', 1, 1, maxAnisotropy), [maxAnisotropy]);
  const bannerTex = useMemo(() => getSaffronBannerTexture(), []);
  const shadowTex = useMemo(() => getContactShadowTexture(), []);

  const geos = useMemo<PillarGeometries>(
    () => ({
      flutedShaft: createFlutedShaftGeometry(1, 16, 0.43, 0.37),
      lotusCapital: createLotusCapitalGeometry(),
      lotusBase: createLotusBaseGeometry(),
      plinthBox: ensureAOChannel(new RoundedBoxGeometry(1.42, 0.4, 1.42, 2, 0.045)),
      waistBox: ensureAOChannel(new RoundedBoxGeometry(1.14, 0.34, 1.14, 2, 0.038)),
      abacusBox: ensureAOChannel(new RoundedBoxGeometry(1.14, 0.16, 1.14, 2, 0.03)),
      corbelLong: ensureAOChannel(new RoundedBoxGeometry(1.74, 0.22, 0.44, 2, 0.032)),
      corbelCross: ensureAOChannel(new RoundedBoxGeometry(0.44, 0.22, 1.74, 2, 0.032)),
      bellGeo: createTempleBellGeometry(),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
    };
  }, [geos]);

  return (
    <group name="temple_architecture">
      {/* Left shadowed framing colonnade for menu readability */}
      <CarvedPillar position={[-4.65, 0, 2.75]} height={6.35} scale={1.1} rotationY={0.2} withVine stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />
      <CarvedPillar position={[-5.3, 0, -0.4]} height={6.15} scale={1.08} rotationY={0.08} stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />
      <CarvedPillar position={[-4.15, 0, -3.6]} height={5.8} broken scale={1.02} withVine stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />

      {/* Left carved beveled lintel beam */}
      <group position={[-4.98, 6.26, 1.2]} rotation={[0, -0.18, 0.014]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.08, 0.58, 4.8]} />
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#6f706c"
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[1.42, 0.22, 5.05]} />
          <meshStandardMaterial map={ruinTex.map} normalMap={ruinTex.normalMap} color="#5e605d" roughness={0.78} />
        </mesh>
      </group>

      {/* Rear monumental carved Indian sanctum Torana archway */}
      <group position={[0.55, 0, -6.3]}>
        <CarvedPillar position={[-2.65, 0, 0]} height={6.65} scale={1.14} withVine stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />
        <CarvedPillar position={[2.65, 0, 0]} height={6.65} scale={1.14} withVine stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />

        {/* Carved lintel beam & decorative torana cornice */}
        <mesh position={[0, 6.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[7.6, 0.74, 1.38]} />
          <meshStandardMaterial
            map={blockTex.map}
            normalMap={blockTex.normalMap}
            roughnessMap={blockTex.roughnessMap}
            color="#81817c"
            roughness={0.7}
          />
        </mesh>
        {/* Stepped Nagara shikhara crest broken organically on the right */}
        <mesh position={[-1.08, 7.42, 0]} rotation={[0, 0, 0.025]} castShadow receiveShadow>
          <boxGeometry args={[4.5, 0.64, 1.2]} />
          <meshStandardMaterial map={ruinTex.map} normalMap={ruinTex.normalMap} color="#747571" roughness={0.74} />
        </mesh>
        <mesh position={[-1.58, 8.02, 0]} rotation={[0, 0, 0.04]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 0.56, 0.98]} />
          <meshStandardMaterial map={stoneTex.map} normalMap={stoneTex.normalMap} color="#7e7e78" roughness={0.72} />
        </mesh>
        <mesh position={[-1.85, 8.54, 0]} rotation={[0.04, 0.2, 0.06]} castShadow>
          <cylinderGeometry args={[0.72, 0.86, 0.44, 14]} />
          <meshStandardMaterial map={ruinTex.map} normalMap={ruinTex.normalMap} color="#6f706b" roughness={0.78} />
        </mesh>

        {/* Hanging patinated brass temple bells swaying inside the gateway */}
        <HangingBell position={[-1.65, 6.4, 0.12]} chainLen={1.25} bellGeo={geos.bellGeo} metalTex={metalTex} seed={0.8} awakeningRef={awakeningRef} />
        <HangingBell position={[1.72, 6.4, 0.12]} chainLen={1.08} bellGeo={geos.bellGeo} metalTex={metalTex} seed={2.5} awakeningRef={awakeningRef} />

        {/* Torn saffron temple flags fluttering on gateway flanks */}
        <SaffronFlag position={[-3.35, 7.05, 0.35]} scale={1.15} seed={1.2} bannerTex={bannerTex} awakeningRef={awakeningRef} />
        <SaffronFlag position={[3.3, 6.95, 0.3]} scale={0.95} seed={3.7} bannerTex={bannerTex} awakeningRef={awakeningRef} />

        {/* Weathered ruined wing walls */}
        <mesh position={[-4.65, 1.65, 0.25]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 3.3, 0.88]} />
          <meshStandardMaterial map={ruinTex.map} normalMap={ruinTex.normalMap} roughnessMap={ruinTex.roughnessMap} color="#686a66" roughness={0.78} />
        </mesh>
        <mesh position={[4.35, 1.25, 0.25]} rotation={[0, 0, -0.04]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 2.5, 0.88]} />
          <meshStandardMaterial map={ruinTex.map} normalMap={ruinTex.normalMap} roughnessMap={ruinTex.roughnessMap} color="#6d6e6a" roughness={0.78} />
        </mesh>
      </group>

      {/* Weathered elephant sculptures guarding the rear sanctum gateway */}
      <WeatheredElephantStatue position={[-3.25, 0, -4.1]} rotationY={0.35} rockTex={rockTex} shadowTex={shadowTex} scale={0.88} />
      <WeatheredElephantStatue position={[4.3, 0, -4.1]} rotationY={-0.42} rockTex={rockTex} shadowTex={shadowTex} scale={0.88} />

      {/* Large broken stone guardian sculpture on far left courtyard ruin */}
      <BrokenGuardianSculpture position={[-6.4, 0, -3.9]} rotationY={0.62} rockTex={rockTex} shadowTex={shadowTex} scale={1.08} />

      {/* Right ruined colonnade framing Veer */}
      <CarvedPillar position={[5.45, 0, -2.5]} height={5.9} scale={1.06} rotationY={-0.3} withVine stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />
      <CarvedPillar position={[5.95, 0, 1.6]} height={5.6} broken scale={1.0} rotationY={0.45} stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />
      <CarvedPillar position={[4.45, 0, -5.6]} height={5.4} broken scale={0.95} stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />

      {/* Distant ancient Nagara temple shikhara towers rising out of the misty cliff complex */}
      <DistantShikharaTower position={[-13.5, -3.8, -19.5]} scale={1.15} blockTex={ruinTex} />
      <DistantShikharaTower position={[14.8, -5.2, -23.5]} scale={1.32} blockTex={ruinTex} />

      {/* Fallen fluted column drum lying naturally on courtyard */}
      <group position={[-2.9, 0.36, -1.7]} rotation={[Math.PI / 2, 0.12, 0.65]}>
        <mesh geometry={geos.flutedShaft} scale={[0.92, 2.05, 0.92]} castShadow receiveShadow>
          <meshStandardMaterial
            map={stoneTex.map}
            normalMap={stoneTex.normalMap}
            roughnessMap={stoneTex.roughnessMap}
            color="#757570"
            roughness={0.76}
          />
        </mesh>
      </group>

      {/* Foreground right edge pillar silhouette for cinematic parallax */}
      <CarvedPillar position={[5.95, 0, 4.95]} height={6.6} scale={1.16} rotationY={-0.5} withVine stoneTex={stoneTex} blockTex={blockTex} barkTex={barkTex} shadowTex={shadowTex} geos={geos} />
    </group>
  );
}
