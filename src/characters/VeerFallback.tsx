import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import {
  getDarkLeatherTextures,
  getHammeredBronzeTextures,
  getWovenSaffronTextures,
} from '../utils/textures';

/**
 * Sculpted Warrior Silhouette — Veer (Phase 1.1b)
 *
 * Original procedural fallback (swappable for a rigged GLB at `public/models/veer.glb`
 * in Phase 2):
 * - Framed at ~78% viewport X, boots grounded at ~89% Y, body height ~47% of frame.
 * - Single deep burnt saffron sash with matte woven grain & muted gold embroidered
 *   border, pinned cleanly beneath the waist belt, tapering asymmetrically above the calf
 *   with irregular soft folds and wind increasing gently toward the hem.
 * - Raised leather neck collar/gorget covering the neck seam.
 * - Layered hammered dark bronze back armour with central spine rib and brass rivets.
 * - Roughened antique bronze shoulder pauldrons.
 * - Both arms and curved talwar sword kept cleanly unobstructed.
 * - Natural slightly staggered contrapposto stance facing the Divine Bow.
 */

export function createLathe(profile: Array<[number, number]>, segs = 22): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Single sculpted deep burnt saffron sash geometry:
 * - Top row (y = 0) hugs tightly behind the waist belt (pinned, zero seam gap).
 * - Tapers slightly then sweeps into a subtle asymmetric hem ending above the calf.
 * - Irregular multi-harmonic soft folds instead of stiff corrugated ridges.
 */
export function createAsymmetricSashGeometry(): THREE.BufferGeometry {
  const topWidth = 0.28;
  const height = 0.36;
  const segX = 20;
  const segY = 24;
  const geo = new THREE.PlaneGeometry(topWidth, height, segX, segY);
  // Shift so top edge is pinned at y = 0 and descends to -height
  geo.translate(0, -height * 0.5, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Clamp strictly to [0, 1] because Float32 translate can leave top row at +7.15e-9,
    // which previously made v negative and caused Math.pow(v, fractional) to return NaN.
    const u = Math.max(0, Math.min(1, x / topWidth + 0.5)); // 0 left .. 1 right
    const v = Math.max(0, Math.min(1, -y / height)); // 0 pinned top .. 1 hem bottom
    const pinnedY = v === 0 ? 0 : y;

    // Slight graceful taper with asymmetric diagonal cut ending above the calf/knee
    const widthScale = 1.0 - v * 0.14 + Math.sin(v * Math.PI) * 0.08;
    const hemDrop = (1 - u) * 0.075 + Math.sin(u * Math.PI) * 0.022;
    const newY = pinnedY - hemDrop * Math.pow(v, 1.3);

    // Gentle sway sweeping slightly left toward Veer's trailing side, clear of right arm
    const sweepX = -Math.pow(v, 1.55) * 0.11;
    // Slight arc along top edge so sash wraps naturally around the curved waist belt
    const beltWrapZ = -Math.pow((u - 0.5) * 1.8, 2) * -0.042 * (1 - v * 0.7);
    // Natural outward curve clearing rear calf & knee
    const backCurveZ = -Math.sin(v * Math.PI * 0.65) * 0.045 - v * 0.04;

    // Irregular soft organic drapery folds (stronger near mid/hem, flat at pinned belt edge)
    const foldAmp = Math.pow(v, 0.85) * 0.028;
    const fold =
      (Math.sin(u * Math.PI * 3.1 + 0.4) * 0.55 +
        Math.sin(u * Math.PI * 5.7 - 0.9 + v * 1.4) * 0.3 +
        Math.cos(u * Math.PI * 2.2 + 1.1) * 0.15) *
      foldAmp;

    pos.setX(i, x * widthScale + sweepX);
    pos.setY(i, newY);
    pos.setZ(i, beltWrapZ + backCurveZ + fold);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** Curved dorsal armor plate segment conforming smoothly across the upper back */
export function createBackPlate(
  radiusTop: number,
  radiusBot: number,
  height: number,
  arc = Math.PI * 0.52,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    radiusTop,
    radiusBot,
    height,
    18,
    2,
    true,
    Math.PI - arc * 0.5,
    arc,
  );
  geo.scale(1.12, 1.0, 0.72);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function VeerFallback({ maxAnisotropy = 8 }: { maxAnisotropy?: number }) {
  const bodyRef = useRef<THREE.Group>(null);
  const chestRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const hairTailRef = useRef<THREE.Mesh>(null);
  const runeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const timeRef = useRef(0);

  const saffronTex = useMemo(() => getWovenSaffronTextures(maxAnisotropy), [maxAnisotropy]);
  const bronzeTex = useMemo(() => getHammeredBronzeTextures(maxAnisotropy), [maxAnisotropy]);
  const leatherTex = useMemo(() => getDarkLeatherTextures(maxAnisotropy), [maxAnisotropy]);

  const geos = useMemo(() => {
    // Athletic tapered torso (broad lats/shoulders tapering to defined waist)
    const torso = createLathe(
      [
        [0.165, 0.0],
        [0.178, 0.11],
        [0.205, 0.25],
        [0.248, 0.41],
        [0.268, 0.5],
        [0.215, 0.57],
        [0.105, 0.61],
      ],
      24,
    );
    torso.scale(1.12, 1.0, 0.72);

    // Raised thick leather collar/gorget bridging shoulders cleanly into the neck
    const collar = createLathe(
      [
        [0.145, 0.0],
        [0.132, 0.04],
        [0.104, 0.095],
        [0.098, 0.145],
        [0.088, 0.155],
      ],
      24,
    );
    collar.scale(1.06, 1.0, 0.94);

    // Sculpted calf / wrapped leather boot
    const calf = createLathe(
      [
        [0.052, 0.0],
        [0.056, 0.11],
        [0.078, 0.27],
        [0.082, 0.36],
        [0.068, 0.45],
      ],
      18,
    );

    // Muscular draped thigh
    const thigh = createLathe(
      [
        [0.072, 0.0],
        [0.096, 0.15],
        [0.118, 0.34],
        [0.122, 0.48],
      ],
      18,
    );

    // Contoured upper arm (deltoid -> bicep -> elbow)
    const upperArm = createLathe(
      [
        [0.048, -0.32],
        [0.058, -0.22],
        [0.072, -0.11],
        [0.078, -0.02],
        [0.056, 0.04],
      ],
      16,
    );

    // Contoured forearm / leather arm guard
    const forearm = createLathe(
      [
        [0.036, -0.28],
        [0.044, -0.17],
        [0.056, -0.06],
        [0.05, 0.0],
      ],
      16,
    );

    // Curved ancient Indian Talwar scabbard
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.052, 0.34, 0.088, 0.85);
    shape.lineTo(0.052, 0.93);
    shape.quadraticCurveTo(0.004, 0.35, -0.028, 0);
    shape.closePath();
    const talwar = new THREE.ExtrudeGeometry(shape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    });

    // Segmented curved dorsal bronze back plates
    const backPlateTop = createBackPlate(0.27, 0.25, 0.15, Math.PI * 0.54);
    const backPlateMid = createBackPlate(0.246, 0.226, 0.14, Math.PI * 0.48);
    const backPlateLow = createBackPlate(0.22, 0.2, 0.13, Math.PI * 0.42);

    const sash = createAsymmetricSashGeometry();

    return {
      torso,
      collar,
      calf,
      thigh,
      upperArm,
      forearm,
      talwar,
      backPlateTop,
      backPlateMid,
      backPlateLow,
      sash,
    };
  }, []);

  const mats = useMemo(() => {
    const sash = new THREE.MeshStandardMaterial({
      map: saffronTex.map,
      normalMap: saffronTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: saffronTex.roughnessMap,
      roughness: 1.0, // Driven cleanly by matte woven roughnessMap (~0.92)
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    // Subtle wind increasing smoothly from pinned belt edge (y=0) down toward the hem
    sash.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      sash.userData.shader = shader;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float pin = clamp(-position.y / 0.44, 0.0, 1.0);
        // Avoid GLSL pow(0.0, y) which is undefined on several WebGL/ANGLE drivers
        float swayAmp = pin * pow(max(pin, 0.0001), 0.65);
        float gust = sin(uTime * 1.9 + position.y * 6.5 + position.x * 5.5) * 0.032;
        float ripple = cos(uTime * 3.1 + position.y * 10.5 + position.x * 3.2) * 0.012;
        transformed.z += (gust + ripple) * swayAmp;
        transformed.x += sin(uTime * 1.45 + position.y * 4.8) * 0.019 * swayAmp;
        `,
      );
    };

    return {
      skin: new THREE.MeshStandardMaterial({
        color: '#63402c',
        roughness: 0.62,
        metalness: 0.04,
      }),
      hair: new THREE.MeshStandardMaterial({
        color: '#151211',
        roughness: 0.78,
        metalness: 0.05,
      }),
      leather: new THREE.MeshStandardMaterial({
        map: leatherTex.map,
        normalMap: leatherTex.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: leatherTex.roughnessMap,
        roughness: 1.0,
        metalness: 0.08,
      }),
      bronze: new THREE.MeshStandardMaterial({
        map: bronzeTex.map,
        normalMap: bronzeTex.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: bronzeTex.roughnessMap,
        color: '#a87d4a',
        roughness: 1.0, // Roughened hammered antique bronze (0.58–0.92 via map)
        metalness: 0.72,
      }),
      goldTrim: new THREE.MeshStandardMaterial({
        color: '#b88d44',
        roughness: 0.42,
        metalness: 0.86,
      }),
      rivet: new THREE.MeshStandardMaterial({
        color: '#c9a15a',
        roughness: 0.36,
        metalness: 0.88,
      }),
      dhoti: new THREE.MeshStandardMaterial({
        map: leatherTex.map,
        color: '#3f281c',
        roughness: 0.92,
        metalness: 0.02,
      }),
      sash,
      rudraksha: new THREE.MeshStandardMaterial({
        color: '#3d2213',
        roughness: 0.82,
        metalness: 0.02,
      }),
    };
  }, [saffronTex, bronzeTex, leatherTex]);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [geos, mats]);

  // Small brass rivets positioned cleanly on the outer surface of the dorsal armor plates
  const dorsalRivets = useMemo<Array<[number, number, number]>>(() => {
    const pts: Array<[number, number, number]> = [];
    const rows = [
      { y: 0.45, rX: 0.26 * 1.12, rZ: 0.26 * 0.72, xs: [-0.21, -0.11, 0.11, 0.21] },
      { y: 0.33, rX: 0.236 * 1.12, rZ: 0.236 * 0.72, xs: [-0.18, -0.09, 0.09, 0.18] },
      { y: 0.21, rX: 0.21 * 1.12, rZ: 0.21 * 0.72, xs: [-0.15, -0.075, 0.075, 0.15] },
    ];
    for (const row of rows) {
      for (const x of row.xs) {
        const z = -0.014 - Math.sqrt(Math.max(0.01, 1 - (x / row.rX) ** 2)) * row.rZ - 0.004;
        pts.push([x, row.y, z]);
      }
    }
    return pts;
  }, []);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    const breath = Math.sin(t * 1.15);

    if (mats.sash.userData.shader) {
      mats.sash.userData.shader.uniforms.uTime.value = t;
    }

    if (chestRef.current) {
      chestRef.current.position.y = 0.99 + breath * 0.009;
      chestRef.current.scale.set(1 + breath * 0.007, 1 + breath * 0.005, 1 + breath * 0.009);
    }
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.38) * 0.036;
      headRef.current.rotation.x = -0.04 + breath * 0.012;
    }
    if (bodyRef.current) {
      bodyRef.current.rotation.z = Math.sin(t * 0.48) * 0.007;
    }
    if (hairTailRef.current) {
      hairTailRef.current.rotation.x = 0.3 + Math.sin(t * 2.5) * 0.055;
      hairTailRef.current.rotation.z = -0.05 + Math.cos(t * 1.8) * 0.035;
    }
    if (runeMatRef.current) {
      runeMatRef.current.emissiveIntensity = 1.35 + Math.sin(t * 1.75) * 0.35;
    }
  });

  const [vx, vy, vz] = SCENE_LAYOUT.veerPos;

  return (
    <group
      name="character_veer"
      position={[vx, vy, vz]}
      rotation={[0, SCENE_LAYOUT.veerYaw, 0]}
      scale={1.24}
    >
      <group ref={bodyRef}>
        {/* Stronger natural slightly staggered contrapposto stance — both boots flat on y=0 */}
        {/* Left leg: stepped forward toward the bow, angled slightly outward */}
        <group position={[-0.175, 0, 0.085]} rotation={[0.045, -0.18, -0.035]}>
          <mesh position={[0, 0.052, 0.068]} scale={[1.02, 0.62, 1.56]} material={mats.leather} castShadow>
            <sphereGeometry args={[0.072, 12, 10]} />
          </mesh>
          <mesh geometry={geos.calf} position={[0, 0.075, 0]} material={mats.leather} castShadow />
          {/* Bronze shin wrap & knee guard */}
          <mesh position={[0, 0.32, 0]} material={mats.goldTrim}>
            <torusGeometry args={[0.076, 0.009, 6, 16]} />
          </mesh>
          <mesh position={[0, 0.5, 0.042]} material={mats.bronze} castShadow>
            <sphereGeometry args={[0.067, 12, 10]} />
          </mesh>
          <mesh geometry={geos.thigh} position={[0, 0.47, 0]} material={mats.dhoti} castShadow />
        </group>

        {/* Right leg: braced back, anchoring weight firmly behind */}
        <group position={[0.185, 0, -0.075]} rotation={[-0.035, 0.2, 0.04]}>
          <mesh position={[0, 0.052, 0.068]} scale={[1.02, 0.62, 1.56]} material={mats.leather} castShadow>
            <sphereGeometry args={[0.072, 12, 10]} />
          </mesh>
          <mesh geometry={geos.calf} position={[0, 0.075, 0]} material={mats.leather} castShadow />
          <mesh position={[0, 0.32, 0]} material={mats.goldTrim}>
            <torusGeometry args={[0.076, 0.009, 6, 16]} />
          </mesh>
          <mesh position={[0, 0.5, 0.042]} material={mats.bronze} castShadow>
            <sphereGeometry args={[0.067, 12, 10]} />
          </mesh>
          <mesh geometry={geos.thigh} position={[0, 0.47, 0]} material={mats.dhoti} castShadow />
        </group>

        {/* Draped waist/hip dhoti */}
        <mesh position={[0, 0.9, 0]} scale={[1.12, 0.96, 0.8]} material={mats.dhoti} castShadow>
          <sphereGeometry args={[0.242, 22, 14]} />
        </mesh>

        {/* Wrapped saffron waistband tucked cleanly beneath the leather & bronze belt */}
        <mesh position={[0, 0.945, 0]} scale={[1.13, 1.0, 0.78]} material={mats.sash} castShadow>
          <cylinderGeometry args={[0.208, 0.222, 0.075, 22]} />
        </mesh>

        {/* Clearly visible thick sculpted leather waist belt with bronze clasp & rivets */}
        <mesh position={[0, 0.995, 0]} scale={[1.13, 1.0, 0.78]} material={mats.leather} castShadow>
          <cylinderGeometry args={[0.214, 0.222, 0.088, 22]} />
        </mesh>
        <mesh position={[0, 0.995, 0]} scale={[1.14, 1.0, 0.79]} rotation={[Math.PI / 2, 0, 0]} material={mats.goldTrim}>
          <torusGeometry args={[0.205, 0.008, 6, 26]} />
        </mesh>
        {/* Rear central belt bronze plate */}
        <mesh position={[0, 0.995, -0.175]} material={mats.bronze} castShadow>
          <boxGeometry args={[0.115, 0.078, 0.024]} />
        </mesh>
        {[-0.04, 0.04].map((rx, i) => (
          <mesh key={i} position={[rx, 0.995, -0.189]} material={mats.rivet}>
            <sphereGeometry args={[0.008, 8, 8]} />
          </mesh>
        ))}

        {/* Small curved hip tassets flanking left and right (clear of sash) */}
        {[-0.17, 0.17].map((tx, i) => (
          <mesh
            key={i}
            position={[tx, 0.885, -0.118]}
            rotation={[-0.14, tx > 0 ? 0.55 : -0.55, tx > 0 ? -0.06 : 0.06]}
            material={mats.bronze}
            castShadow
          >
            <boxGeometry args={[0.092, 0.14, 0.02]} />
          </mesh>
        ))}

        {/* SINGLE deep burnt saffron sash pinned snugly beneath the lower belt edge, ending above calf */}
        <mesh
          geometry={geos.sash}
          position={[-0.02, 0.955, -0.175]}
          rotation={[0.04, -0.08, 0]}
          material={mats.sash}
          castShadow
        />

        {/* Upper athletic torso */}
        <group ref={chestRef} position={[0, 0.99, 0]}>
          {/* Continuous textured dark leather cuirass */}
          <mesh geometry={geos.torso} material={mats.leather} castShadow />

          {/* Layered hammered dark bronze back armour plates (3 articulated lames) */}
          <mesh geometry={geos.backPlateTop} position={[0, 0.45, -0.014]} material={mats.bronze} castShadow />
          <mesh geometry={geos.backPlateMid} position={[0, 0.33, -0.014]} material={mats.bronze} castShadow />
          <mesh geometry={geos.backPlateLow} position={[0, 0.21, -0.014]} material={mats.bronze} castShadow />

          {/* Central vertical hammered bronze spine ridge */}
          <mesh position={[0, 0.34, -0.188]} rotation={[0.06, 0, 0]} material={mats.goldTrim} castShadow>
            <boxGeometry args={[0.042, 0.36, 0.022]} />
          </mesh>
          {/* Small brass rivets lining the dorsal plates */}
          {dorsalRivets.map((rp, i) => (
            <mesh key={i} position={rp} material={mats.rivet}>
              <sphereGeometry args={[0.0085, 8, 8]} />
            </mesh>
          ))}

          {/* Crossed weathered leather baldrics with subtle bronze buckle medallion */}
          <mesh position={[0, 0.32, -0.172]} rotation={[0, 0, 0.56]} material={mats.leather}>
            <boxGeometry args={[0.56, 0.036, 0.022]} />
          </mesh>
          <mesh position={[0, 0.32, -0.172]} rotation={[0, 0, -0.56]} material={mats.leather}>
            <boxGeometry args={[0.56, 0.036, 0.022]} />
          </mesh>
          <mesh position={[0, 0.32, -0.2]} rotation={[Math.PI / 2, 0, 0]} material={mats.bronze}>
            <cylinderGeometry args={[0.056, 0.056, 0.022, 12]} />
          </mesh>
          <mesh position={[0, 0.32, -0.212]} material={mats.rivet}>
            <sphereGeometry args={[0.016, 10, 8]} />
          </mesh>

          {/* Rudraksha bead necklace resting around collar base */}
          <mesh position={[0, 0.535, 0]} rotation={[Math.PI / 2 + 0.16, 0, 0]} material={mats.rudraksha}>
            <torusGeometry args={[0.142, 0.016, 8, 24]} />
          </mesh>

          {/* Raised layered leather neck collar / gorget covering the neck seam completely */}
          <group position={[0, 0.515, 0]}>
            <mesh geometry={geos.collar} material={mats.leather} castShadow />
            <mesh position={[0, 0.132, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.bronze}>
              <torusGeometry args={[0.101, 0.01, 8, 22]} />
            </mesh>
            <mesh position={[0, 0.035, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.goldTrim}>
              <torusGeometry args={[0.136, 0.008, 6, 24]} />
            </mesh>
          </group>

          {/* Roughened hammered antique bronze shoulder pauldrons with rivets */}
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[side * 0.286, 0.458, 0]}
              rotation={[0, 0, side * -0.24]}
            >
              <mesh scale={[1.18, 0.84, 1.22]} material={mats.bronze} castShadow>
                <sphereGeometry args={[0.142, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              </mesh>
              <mesh position={[side * 0.03, -0.052, 0]} scale={[1.06, 0.58, 1.12]} material={mats.leather} castShadow>
                <sphereGeometry args={[0.126, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              </mesh>
              <mesh position={[side * 0.012, -0.012, 0]} rotation={[0, 0, side * 0.2]} material={mats.goldTrim}>
                <torusGeometry args={[0.134, 0.011, 6, 18, Math.PI]} />
              </mesh>
              {/* Small rivets along outer lower pauldron rim */}
              {[
                { x: 0.145, z: -0.08 },
                { x: 0.165, z: 0 },
                { x: 0.145, z: 0.08 },
              ].map((rp, ri) => (
                <mesh key={ri} position={[side * rp.x, -0.018, rp.z]} material={mats.rivet}>
                  <sphereGeometry args={[0.0085, 8, 8]} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Left sculpted arm — held cleanly clear of torso and sash */}
          <group position={[-0.335, 0.415, 0.015]} rotation={[0.09, 0, 0.26]}>
            <mesh geometry={geos.upperArm} material={mats.skin} castShadow />
            <mesh geometry={geos.forearm} position={[0, -0.285, 0.02]} rotation={[-0.24, 0, 0]} material={mats.leather} castShadow />
            <mesh position={[0, -0.56, 0.085]} material={mats.skin}>
              <sphereGeometry args={[0.044, 10, 10]} />
            </mesh>
          </group>

          {/* Right sculpted arm — held clearly outside hip with subtle golden Astra markings */}
          <group position={[0.335, 0.415, 0.025]} rotation={[0.14, 0, -0.26]}>
            <mesh geometry={geos.upperArm} material={mats.skin} castShadow />
            {[-0.08, -0.18, -0.26].map((ry, i) => (
              <mesh key={i} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.068 - i * 0.006, 0.0045, 6, 18]} />
                <meshStandardMaterial
                  ref={i === 0 ? runeMatRef : undefined}
                  color="#ffd98a"
                  emissive="#ffaa2e"
                  emissiveIntensity={1.5}
                  roughness={0.22}
                  toneMapped={false}
                />
              </mesh>
            ))}
            <mesh geometry={geos.forearm} position={[0, -0.285, 0.02]} rotation={[-0.2, 0, 0]} material={mats.leather} castShadow />
            <mesh position={[0.042, -0.41, 0.04]} rotation={[-0.2, 0, 0]}>
              <boxGeometry args={[0.012, 0.19, 0.014]} />
              <meshStandardMaterial
                color="#ffdc8c"
                emissive="#ffaa2c"
                emissiveIntensity={1.45}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, -0.56, 0.085]} material={mats.skin}>
              <sphereGeometry args={[0.044, 10, 10]} />
            </mesh>
          </group>

          {/* Ancient curved Indian Talwar sword strapped across Veer's upper back — clear of sash */}
          <group position={[-0.19, 0.46, -0.23]} rotation={[0.08, 0, -2.26]}>
            <mesh geometry={geos.talwar} material={mats.leather} castShadow />
            <mesh position={[0.03, -0.02, 0.008]} material={mats.goldTrim}>
              <boxGeometry args={[0.14, 0.03, 0.046]} />
            </mesh>
            <mesh position={[0.03, -0.1, 0.008]} material={mats.bronze}>
              <cylinderGeometry args={[0.02, 0.02, 0.14, 10]} />
            </mesh>
            <mesh position={[0.03, -0.18, 0.008]} rotation={[Math.PI / 2, 0, 0]} material={mats.goldTrim}>
              <cylinderGeometry args={[0.044, 0.044, 0.016, 14]} />
            </mesh>
          </group>

          {/* Sculpted neck tucked cleanly inside raised leather collar, skull, hair cap, bun */}
          <group ref={headRef} position={[0, 0.565, 0]}>
            <mesh position={[0, 0.05, 0]} material={mats.skin}>
              <cylinderGeometry args={[0.066, 0.084, 0.15, 16]} />
            </mesh>
            <mesh position={[0, 0.195, 0.01]} scale={[0.92, 1.12, 1.0]} material={mats.skin} castShadow>
              <sphereGeometry args={[0.115, 20, 16]} />
            </mesh>
            <mesh position={[0, 0.215, -0.012]} scale={[0.97, 1.06, 1.05]} material={mats.hair} castShadow>
              <sphereGeometry args={[0.119, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
            </mesh>
            <mesh position={[0, 0.285, -0.095]} scale={[1.0, 0.9, 1.1]} material={mats.hair} castShadow>
              <sphereGeometry args={[0.06, 14, 12]} />
            </mesh>
            <mesh position={[0, 0.285, -0.078]} rotation={[0.85, 0, 0]} material={mats.goldTrim}>
              <torusGeometry args={[0.048, 0.008, 6, 16]} />
            </mesh>
            <mesh ref={hairTailRef} position={[0, 0.215, -0.14]} scale={[0.7, 1.0, 0.35]} material={mats.hair}>
              <coneGeometry args={[0.045, 0.24, 8]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
