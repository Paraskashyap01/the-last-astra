import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WeaponMaterialSet } from './WeaponMaterials';
import { createDivineChannelMaterial } from '../shaders/divineEnergyShader';
import { AwakeningState } from '../config/astraConfig';

/** Exact local-space bowstring nock anchor points (used by EnergyString for zero gap) */
export const UPPER_NOCK_LOCAL = new THREE.Vector3(0.245, 0.875, 0);
export const LOWER_NOCK_LOCAL = new THREE.Vector3(0.245, -0.875, 0);

/** Validates that a generated BufferGeometry has finite positions, normals, and bounding volumes. */
function validateGeometry(geo: THREE.BufferGeometry, name: string): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      console.warn(`[DIVYADHANU] Non-finite vertex fixed in ${name} at ${i}`);
      pos.setXYZ(i, 0, 0, 0);
    }
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  for (let i = 0; i < nrm.count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) {
      nrm.setXYZ(i, 0, 1, 0);
    }
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Lofts a sculpted beveled blade-like cross-section along a 3D spline with independent
 * chord width (along the bow curve normal in XY) and thickness (Z depth).
 * Produces crisp, multifaceted forged weapon geometry instead of round tubes.
 */
function buildLoftedLimbGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  profile: Array<[number, number]>,
  widthFn: (t: number) => number,
  thickFn: (t: number) => number,
  offsetNormalFn?: (t: number) => number,
  uvMode: 'continuous' | 'ribbon' = 'continuous',
  flipOutward = false,
): THREE.BufferGeometry {
  const ringLen = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const xyNormal = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segments; i++) {
    const t = Math.min(1, Math.max(0, i / segments));
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan);
    tan.normalize();
    // Outward normal lying in the bow plane (pointing consistently away from the bowstring)
    xyNormal.set(-tan.y, tan.x, 0).normalize();
    if (flipOutward) xyNormal.negate();
    if (xyNormal.lengthSq() < 1e-6) xyNormal.set(-1, 0, 0);

    const w = Math.max(0.002, widthFn(t));
    const th = Math.max(0.001, thickFn(t));
    const nOff = offsetNormalFn ? offsetNormalFn(t) : 0;

    for (let j = 0; j < ringLen; j++) {
      const [pu, pv] = profile[j];
      const vx = pt.x + xyNormal.x * (pu * w + nOff) + zAxis.x * (pv * th);
      const vy = pt.y + xyNormal.y * (pu * w + nOff) + zAxis.y * (pv * th);
      const vz = pt.z + pv * th;
      positions.push(vx, vy, vz);
      uvs.push(t, uvMode === 'ribbon' ? j / Math.max(1, ringLen - 1) : j / ringLen);
    }
  }

  for (let i = 0; i < segments; i++) {
    const a0 = i * ringLen;
    const b0 = (i + 1) * ringLen;
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      if (uvMode === 'ribbon' && j === ringLen - 1) continue;
      const a = a0 + j;
      const b = b0 + j;
      const c = b0 + jn;
      const d = a0 + jn;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return validateGeometry(geo, 'divyadhanu_lofted_limb');
}

/** Creates a slender curved celestial Garuda feather blade for limb shoulder ornamentation */
function createFeatherGeometry(length: number, width: number, curveAmt: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.85, length * 0.34, width * 0.25, length * 0.78);
  shape.quadraticCurveTo(0.0, length * 1.02, -width * 0.14, length * 0.86);
  shape.quadraticCurveTo(-width * 0.42, length * 0.42, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0085,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0022,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.0042);

  // Gracefully bend the feather outward along its length
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, y / Math.max(length, 0.001));
    pos.setX(i, pos.getX(i) + t * t * curveAmt);
  }
  return validateGeometry(geo, 'garuda_feather');
}

// Graceful Indian recurve silhouette (half-span ~0.91m -> total ~1.82m tall with finials)
function buildUpperLimbCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.14, 0),
    new THREE.Vector3(0.045, 0.26, 0),
    new THREE.Vector3(0.135, 0.43, 0),
    new THREE.Vector3(0.145, 0.59, 0),
    new THREE.Vector3(0.06, 0.73, 0),
    new THREE.Vector3(0.13, 0.835, 0),
    new THREE.Vector3(0.245, 0.875, 0),
  ]);
}

// 8-point beveled blade/diamond armor cross-section
const BLADE_PROFILE: Array<[number, number]> = [
  [0.52, 0.0], // crisp outer leading ridge
  [0.24, 0.36],
  [-0.18, 0.46],
  [-0.44, 0.24],
  [-0.5, 0.0], // inner belly spine
  [-0.44, -0.24],
  [-0.18, -0.46],
  [0.24, -0.36],
];

// Slender raised ornamental overlay profile
const PLATE_PROFILE: Array<[number, number]> = [
  [0.44, 0.0],
  [0.14, 0.5],
  [-0.22, 0.5],
  [-0.36, 0.0],
  [-0.22, -0.5],
  [0.14, -0.5],
];

// Flat recessed ribbon hugging the bronze cheek for glowing energy channels
const CHANNEL_PROFILE: Array<[number, number]> = [
  [-0.12, 0.0],
  [0.12, 0.0],
];

interface BowLimbsProps {
  materials: WeaponMaterialSet;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
  disableEffects?: boolean;
}

/**
 * DIVYADHANU upper & lower sculpted recurve limbs.
 * Crafted from layered lofted blade cross-sections, internal dark iron frame,
 * reinforced bronze knee collars, gold filigree protective plates, Garuda wing
 * feather blades, engraved energy channels, golden lotus tips, and inlaid micro-gems.
 */
export function BowLimbs({ materials, awakeningRef, disableEffects = false }: BowLimbsProps) {
  const channelMat = useMemo(() => createDivineChannelMaterial(), []);

  const assets = useMemo(() => {
    const upperCurve = buildUpperLimbCurve();
    const lowerCurve = new THREE.CatmullRomCurve3(
      upperCurve.points.map((p) => new THREE.Vector3(p.x, -p.y, p.z)),
    );

    const buildHalf = (curve: THREE.CatmullRomCurve3, isUpper: boolean) => {
      const flip = !isUpper;
      // Primary dark celestial bronze blade body tapering smoothly to tip
      const bronzeBody = buildLoftedLimbGeometry(
        curve,
        42,
        BLADE_PROFILE,
        (t) => 0.068 * (1 - t * 0.58) + Math.sin(t * Math.PI) * 0.018,
        (t) => 0.044 * (1 - t * 0.56) + Math.exp(-Math.pow((t - 0.16) * 4.5, 2)) * 0.014,
        undefined,
        'continuous',
        flip,
      );

      // Internal dark polished iron structural spine visible along rear/belly bevel
      const ironSpine = buildLoftedLimbGeometry(
        curve,
        36,
        BLADE_PROFILE,
        (t) => 0.052 * (1 - t * 0.62),
        (t) => 0.05 * (1 - t * 0.58),
        () => -0.008,
        'continuous',
        flip,
      );

      // Weathered gold filigree edge spine running along the outer leading edge
      const goldEdge = buildLoftedLimbGeometry(
        curve,
        42,
        PLATE_PROFILE,
        (t) => 0.022 * (1 - t * 0.45),
        (t) => 0.028 * (1 - t * 0.48),
        (t) => 0.025 * (1 - t * 0.5),
        'continuous',
        flip,
      );

      // Engraved armor protective faceplate hugging the broad mid-limb section
      const platePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const f = 0.08 + (i / 20) * 0.54;
        platePts.push(curve.getPointAt(f));
      }
      const plateCurve = new THREE.CatmullRomCurve3(platePts);
      const armorPlate = buildLoftedLimbGeometry(
        plateCurve,
        24,
        PLATE_PROFILE,
        (t) => 0.052 * (1 - t * 0.35) * (0.86 + Math.sin(t * Math.PI) * 0.22),
        (t) => 0.051 * (1 - t * 0.32),
        () => -0.004,
        'continuous',
        flip,
      );

      // Two recessed glowing energy channel strips (front & back cheeks)
      const makeChannel = (zSide: number) => {
        const raw = buildLoftedLimbGeometry(
          curve,
          40,
          CHANNEL_PROFILE,
          (t) => 0.036 * (1 - t * 0.52),
          () => 0.002,
          () => -0.003,
          'ribbon',
          flip,
        );
        raw.translate(0, 0, zSide);
        return validateGeometry(raw, 'limb_energy_channel');
      };
      const chFront = makeChannel(0.022);
      const chBack = makeChannel(-0.022);
      const channels = mergeGeometries([chFront, chBack], false);
      chFront.dispose();
      chBack.dispose();

      // Reinforced sculpted knee collars (ring sleeves wrapping around limb joints)
      const collarMeshes: Array<{ pos: THREE.Vector3; rotZ: number; s: number }> = [0.14, 0.38, 0.68, 0.86].map(
        (u) => {
          const p = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          return {
            pos: p,
            rotZ: Math.atan2(tan.y, tan.x) - Math.PI / 2,
            s: 1 - u * 0.45,
          };
        },
      );

      // Sculpted layered Garuda wing feathers sweeping backward along upper/lower outer elbows
      const featherSpecs: Array<{ u: number; len: number; w: number; bend: number; zOff: number; tilt: number }> = [
        { u: 0.26, len: 0.22, w: 0.038, bend: -0.04, zOff: 0.026, tilt: -0.52 },
        { u: 0.34, len: 0.26, w: 0.042, bend: -0.055, zOff: 0.028, tilt: -0.46 },
        { u: 0.44, len: 0.19, w: 0.034, bend: -0.035, zOff: 0.024, tilt: -0.38 },
        { u: 0.74, len: 0.16, w: 0.028, bend: -0.04, zOff: 0.018, tilt: -0.68 },
        { u: 0.82, len: 0.2, w: 0.032, bend: -0.052, zOff: 0.02, tilt: -0.82 },
      ];
      const featherGeos: THREE.BufferGeometry[] = [];
      for (const f of featherSpecs) {
        const pt = curve.getPointAt(f.u);
        const base = createFeatherGeometry(f.len, f.w, f.bend);
        for (const zDir of [1, -1]) {
          const g = base.clone();
          if (!isUpper) g.scale(1, -1, 1);
          g.rotateZ(isUpper ? f.tilt : -f.tilt);
          g.translate(pt.x - 0.025, pt.y, f.zOff * zDir);
          featherGeos.push(g);
        }
        base.dispose();
      }
      const feathers = validateGeometry(mergeGeometries(featherGeos, false), 'limb_feathers');
      featherGeos.forEach((g) => g.dispose());

      // Inlaid micro-gemstone mount anchor positions along the limb shoulders & tips
      const gemPts = [0.22, 0.48, 0.9].map((u) => curve.getPointAt(u));

      return { bronzeBody, ironSpine, goldEdge, armorPlate, channels, collarMeshes, feathers, gemPts };
    };

    const upper = buildHalf(upperCurve, true);
    const lower = buildHalf(lowerCurve, false);

    // Sculpted spear-like lotus golden siyah finial tip shared shape
    const tipShape = new THREE.Shape();
    tipShape.moveTo(0, -0.026);
    tipShape.quadraticCurveTo(0.035, -0.022, 0.088, 0.0);
    tipShape.quadraticCurveTo(0.035, 0.024, 0.012, 0.03);
    tipShape.quadraticCurveTo(-0.018, 0.026, -0.018, -0.01);
    tipShape.closePath();
    const finialGeo = validateGeometry(
      new THREE.ExtrudeGeometry(tipShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.004,
        bevelSegments: 2,
      }),
      'limb_finial',
    );
    finialGeo.translate(0, 0, -0.011);

    const collarGeo = validateGeometry(new THREE.CylinderGeometry(0.044, 0.049, 0.036, 8), 'limb_collar');
    collarGeo.scale(1.0, 1.0, 0.68);
    const gemGeo = validateGeometry(new THREE.OctahedronGeometry(0.016, 0), 'limb_micro_gem');

    return { upper, lower, finialGeo, collarGeo, gemGeo };
  }, []);

  useEffect(() => {
    return () => {
      [assets.upper, assets.lower].forEach((h) => {
        h.bronzeBody.dispose();
        h.ironSpine.dispose();
        h.goldEdge.dispose();
        h.armorPlate.dispose();
        h.channels.dispose();
        h.feathers.dispose();
      });
      assets.finialGeo.dispose();
      assets.collarGeo.dispose();
      assets.gemGeo.dispose();
      channelMat.dispose();
    };
  }, [assets, channelMat]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    channelMat.uniforms.uTime.value += dt;
    const aw = awakeningRef ? awakeningRef.current.limbEnergy : 0;
    channelMat.uniforms.uAwakening.value = THREE.MathUtils.clamp(aw, 0, 1);
    channelMat.uniforms.uIntensity.value = disableEffects ? 0 : 0.9 + aw * 1.4;
  });

  const renderHalf = (h: typeof assets.upper, label: string, isUpper: boolean) => {
    const nock = isUpper ? UPPER_NOCK_LOCAL : LOWER_NOCK_LOCAL;
    return (
      <group name={label}>
        {/* Primary dark celestial bronze blade body */}
        <mesh geometry={h.bronzeBody} material={materials.darkCelestialBronze} castShadow receiveShadow />
        {/* Dark polished iron structural internal spine */}
        <mesh geometry={h.ironSpine} material={materials.darkPolishedIron} castShadow />
        {/* Ornamental weathered gold outer edge filigree */}
        <mesh geometry={h.goldEdge} material={materials.weatheredGold} castShadow />
        {/* Engraved bronze protective mid-limb armor plates */}
        <mesh geometry={h.armorPlate} material={materials.bronzeTrim} castShadow receiveShadow />
        {/* Layered celestial Garuda wing metal feathers */}
        <mesh geometry={h.feathers} material={materials.weatheredGold} castShadow />

        {/* Reinforced riveted knee collars */}
        {h.collarMeshes.map((c, idx) => (
          <mesh
            key={idx}
            geometry={assets.collarGeo}
            material={idx % 2 === 0 ? materials.weatheredGold : materials.bronzeTrim}
            position={[c.pos.x, c.pos.y, 0]}
            rotation={[0, 0, c.rotZ]}
            scale={[c.s, c.s, c.s]}
            castShadow
          />
        ))}

        {/* Golden lotus sculpted finial siyah tip housing the exact string nock */}
        <mesh
          geometry={assets.finialGeo}
          material={materials.weatheredGold}
          position={[nock.x, nock.y, 0]}
          rotation={[0, 0, isUpper ? 0.42 : -0.42]}
          castShadow
        />

        {/* Inlaid translucent amber accent gems */}
        {h.gemPts.map((gp, gi) => (
          <mesh
            key={gi}
            geometry={assets.gemGeo}
            material={materials.microAmberGem}
            position={[gp.x, gp.y, 0.025 * (1 - gi * 0.25)]}
            rotation={[0, 0.4, Math.PI / 4]}
          />
        ))}
        {h.gemPts.map((gp, gi) => (
          <mesh
            key={`b-${gi}`}
            geometry={assets.gemGeo}
            material={materials.microAmberGem}
            position={[gp.x, gp.y, -0.025 * (1 - gi * 0.25)]}
            rotation={[0, 0.4, Math.PI / 4]}
          />
        ))}

        {/* Recessed glowing energy channels flowing outward from grip to tip */}
        {!disableEffects && <mesh geometry={h.channels} material={channelMat} />}
      </group>
    );
  };

  return (
    <group name="divyadhanu_limbs">
      {renderHalf(assets.upper, 'upper_limb', true)}
      {renderHalf(assets.lower, 'lower_limb', false)}
    </group>
  );
}
