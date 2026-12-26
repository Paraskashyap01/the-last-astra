import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WeaponMaterialSet } from './WeaponMaterials';

/** Creates a curved sculpted lotus petal geometry for the central crystal housing */
function createLotusPetalGeo(length: number, width: number, cup: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.9, length * 0.32, width * 0.45, length * 0.72);
  shape.quadraticCurveTo(0, length * 1.05, -width * 0.45, length * 0.72);
  shape.quadraticCurveTo(-width * 0.9, length * 0.32, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.004);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, y / Math.max(length, 0.001));
    pos.setZ(i, pos.getZ(i) + t * t * cup);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

interface BowGripProps {
  materials: WeaponMaterialSet;
}

/**
 * DIVYADHANU central ergonomic riser grip, hand-wrapped dark brown leather handle,
 * carved bronze arrow rest/shelf, ornamental sunburst medallions, and symmetrical
 * lotus-petal housing framing the floating central amber gemstone cleanly.
 */
export function BowGrip({ materials }: BowGripProps) {
  const geos = useMemo(() => {
    const gripCore = new THREE.CylinderGeometry(0.032, 0.034, 0.24, 12);
    gripCore.scale(0.95, 1.0, 0.78);

    // Individual leather wrap ridges for tactile hand-wrapped silhouette
    const wrapBand = new THREE.TorusGeometry(0.0335, 0.0048, 6, 16);
    wrapBand.scale(0.96, 1.0, 0.8);

    // Beveled riser cheeks bridging the grip to the upper/lower limb sockets
    const bridgeGeo = new RoundedBoxGeometry(0.048, 0.14, 0.052, 2, 0.008);

    // Carved antique bronze arrow rest protruding slightly above grip
    const shelfGeo = new RoundedBoxGeometry(0.068, 0.016, 0.044, 2, 0.004);

    // Sculpted lotus petals cradling the floating central crystal aperture (NO intersection!)
    const petalGeo = createLotusPetalGeo(0.095, 0.026, 0.018);

    // Thin circular bronze frame encircling the crystal window
    const apertureFrame = new THREE.TorusGeometry(0.118, 0.012, 10, 28);

    // Sunburst crest spikes radiating delicately from the housing frame
    const spikeGeo = new THREE.ConeGeometry(0.011, 0.048, 4);

    // Rivet studs
    const rivetGeo = new THREE.SphereGeometry(0.0055, 6, 6);

    return {
      gripCore,
      wrapBand,
      bridgeGeo,
      shelfGeo,
      petalGeo,
      apertureFrame,
      spikeGeo,
      rivetGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
    };
  }, [geos]);

  const wrapCount = 9;
  const petalAngles = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i / 8) * Math.PI * 2);

  return (
    <group name="divyadhanu_grip">
      {/* Lower ergonomic hand-wrapped leather grip positioned slightly below the crystal aperture */}
      <group position={[0.02, -0.15, 0]} rotation={[0, 0, -0.06]}>
        <mesh geometry={geos.gripCore} material={materials.wrappedLeather} castShadow receiveShadow />
        {Array.from({ length: wrapCount }).map((_, i) => {
          const y = -0.1 + (i / (wrapCount - 1)) * 0.2;
          return (
            <mesh
              key={i}
              geometry={geos.wrapBand}
              material={i % 3 === 0 ? materials.bronzeTrim : materials.wrappedLeather}
              position={[0, y, 0]}
              rotation={[Math.PI / 2 + 0.14, 0.08, 0]}
            />
          );
        })}
        {/* Upper and lower forged bronze grip ferrules */}
        <mesh position={[0, 0.115, 0]} material={materials.weatheredGold} castShadow>
          <cylinderGeometry args={[0.042, 0.036, 0.032, 12]} />
        </mesh>
        <mesh position={[0, -0.115, 0]} material={materials.weatheredGold} castShadow>
          <cylinderGeometry args={[0.036, 0.046, 0.036, 12]} />
        </mesh>
      </group>

      {/* Carved bronze arrow rest shelf protruding forward/side from riser */}
      <group position={[0.056, -0.03, 0.012]}>
        <mesh geometry={geos.shelfGeo} material={materials.weatheredGold} castShadow />
        <mesh position={[0.024, 0.014, 0.016]} material={materials.bronzeTrim}>
          <boxGeometry args={[0.012, 0.022, 0.01]} />
        </mesh>
      </group>

      {/* Ornate structural iron & bronze riser bridge connecting upper & lower limbs around crystal window */}
      <mesh
        geometry={geos.bridgeGeo}
        material={materials.darkPolishedIron}
        position={[-0.012, 0.15, 0]}
        rotation={[0, 0, -0.22]}
        castShadow
      />
      <mesh
        geometry={geos.bridgeGeo}
        material={materials.darkPolishedIron}
        position={[-0.012, -0.22, 0]}
        rotation={[0, 0, 0.14]}
        castShadow
      />

      {/* Symmetrical lotus-petal gemstone housing framing the floating central crystal at [-0.075, 0.02, 0] */}
      <group name="gemstone_housing" position={[-0.072, 0.02, 0]}>
        {/* Outer heavy dark celestial bronze bezel ring */}
        <mesh geometry={geos.apertureFrame} material={materials.darkCelestialBronze} castShadow />
        {/* Inner thin weathered gold bezel trim */}
        <mesh geometry={geos.apertureFrame} material={materials.weatheredGold} scale={[0.92, 0.92, 0.72]} />

        {/* 8 symmetrical lotus petals cupping forward & backward around the aperture */}
        {petalAngles.map((ang, i) => (
          <group key={i} rotation={[0, 0, ang]}>
            <mesh
              geometry={geos.petalGeo}
              material={i % 2 === 0 ? materials.weatheredGold : materials.bronzeTrim}
              position={[0, 0.088, 0.014]}
              rotation={[-0.24, 0, 0]}
              scale={[0.85, 0.76, 1]}
              castShadow
            />
            <mesh
              geometry={geos.petalGeo}
              material={i % 2 === 0 ? materials.weatheredGold : materials.bronzeTrim}
              position={[0, 0.088, -0.014]}
              rotation={[0.24, Math.PI, 0]}
              scale={[0.85, 0.76, 1]}
              castShadow
            />
            {/* Sunburst spike points radiating subtly along outer rim */}
            <mesh
              geometry={geos.spikeGeo}
              material={materials.weatheredGold}
              position={[0, 0.142, 0]}
              castShadow
            />
            {/* Bronze rivet stud on bezel */}
            <mesh
              geometry={geos.rivetGeo}
              material={materials.weatheredGold}
              position={[0, 0.118, 0.016]}
            />
          </group>
        ))}

        {/* Small upper & lower curved connecting arch arms tying housing into riser */}
        <mesh position={[0.068, 0.112, 0]} rotation={[0, 0, -0.68]} material={materials.darkCelestialBronze} castShadow>
          <boxGeometry args={[0.032, 0.1, 0.036]} />
        </mesh>
        <mesh position={[0.068, -0.112, 0]} rotation={[0, 0, 0.68]} material={materials.darkCelestialBronze} castShadow>
          <boxGeometry args={[0.032, 0.1, 0.036]} />
        </mesh>
      </group>
    </group>
  );
}
