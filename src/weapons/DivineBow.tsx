import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState, DIVINE_WEAPON_IDENTITY } from '../config/astraConfig';
import { getWeaponMaterials } from './WeaponMaterials';
import { BowLimbs } from './BowLimbs';
import { BowGrip } from './BowGrip';
import { DivineCrystal } from './DivineCrystal';
import { EnergyString } from './EnergyString';

export interface DivineBowProps {
  maxAnisotropy?: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
  /** Set true when attaching DIVYADHANU directly to the playable character's hand later */
  standalone?: boolean;
  /** Prepared draw factor (0..1) for future archery gameplay */
  drawAmount?: number;
  /** Allows inspecting pure physical craftsmanship with all magical VFX disabled */
  disableEffects?: boolean;
  /** Shared world-space bounding box updated for exact camera framing */
  boundsRef?: React.MutableRefObject<THREE.Box3>;
}

/**
 * DIVYADHANU — Reusable legendary ancient Indian celestial recurve bow.
 * Crafted from dark celestial bronze, weathered antique gold filigree, forged dark iron,
 * hand-wrapped real Poly Haven leather, floating faceted amber crystal heartstone,
 * engraved internal energy channels, and a taut supernatural bowstring.
 */
export function DivineBow({
  maxAnisotropy = 8,
  awakeningRef,
  standalone = false,
  drawAmount = 0,
  disableEffects = false,
  boundsRef,
}: DivineBowProps) {
  const bowGroupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const materials = useMemo(() => getWeaponMaterials(maxAnisotropy), [maxAnisotropy]);

  // Seed initial finite world bounding box immediately for camera framing calculations
  useEffect(() => {
    if (boundsRef && bowGroupRef.current) {
      bowGroupRef.current.updateWorldMatrix(true, true);
      boundsRef.current.setFromObject(bowGroupRef.current);
    }
  }, [boundsRef]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    const group = bowGroupRef.current;
    if (!group || standalone) return;

    const rise = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.bowRise, 0, 1) : 0;
    const pulse = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.crystalGlow, 0, 1) : 0;

    // Subtle breathing levitation (~42cm above pedestal top, never intersecting) + 20cm awakening rise
    const hoverY =
      Math.sin(t * 0.95) * 0.032 + rise * DIVINE_WEAPON_IDENTITY.awakeningRiseMeters;
    group.position.y = SCENE_LAYOUT.bowBaseY + hoverY;

    // Keep the regal 3/4 profile facing the main menu camera (NO 360° spinning!)
    group.rotation.y = 0.42 + Math.sin(t * 0.34) * 0.14 + pulse * 0.04;
    group.rotation.z = 0.09 + Math.sin(t * 0.58) * 0.022;
    group.rotation.x = Math.sin(t * 0.42) * 0.015;

    if (boundsRef) {
      group.updateWorldMatrix(true, false);
      // Use deterministic local half-extents centered on live bow position for zero per-frame Box3 walk cost
      boundsRef.current.min.set(group.position.x - 0.55, group.position.y - 0.94, group.position.z - 0.45);
      boundsRef.current.max.set(group.position.x + 0.55, group.position.y + 0.94, group.position.z + 0.45);
    }
  });

  const [px, , pz] = SCENE_LAYOUT.pedestalPos;
  const pos: [number, number, number] = standalone
    ? [0, 0, 0]
    : [px, SCENE_LAYOUT.bowBaseY, pz];

  return (
    <group
      ref={bowGroupRef}
      name="divyadhanu_weapon"
      position={pos}
      rotation={standalone ? [0, 0, 0] : [0, 0.42, 0.09]}
    >
      <BowGrip materials={materials} />
      <BowLimbs
        materials={materials}
        awakeningRef={awakeningRef}
        disableEffects={disableEffects}
      />
      <DivineCrystal
        materials={materials}
        awakeningRef={awakeningRef}
        disableEffects={disableEffects}
      />
      <EnergyString
        drawAmount={drawAmount}
        awakeningRef={awakeningRef}
        disableEffects={disableEffects}
      />
    </group>
  );
}
