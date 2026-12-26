import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState, DIVINE_WEAPON_IDENTITY } from '../config/astraConfig';
import { useGameStore } from '../stores/gameStore';
import { weaponManager } from './WeaponManager';
import { getWeaponMaterials } from './WeaponMaterials';
import { BowLimbs } from './BowLimbs';
import { BowGrip } from './BowGrip';
import { DivineCrystal } from './DivineCrystal';
import { EnergyString } from './EnergyString';

export interface DivineBowProps {
  maxAnisotropy?: number;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
  /** Set true when rendering standalone in an isolated viewer */
  standalone?: boolean;
  /** Prepared draw factor (0..1) for future archery gameplay */
  drawAmount?: number;
  /** Allows inspecting pure physical craftsmanship with all magical VFX disabled */
  disableEffects?: boolean;
  /** Shared world-space bounding box updated for exact camera framing */
  boundsRef?: React.MutableRefObject<THREE.Box3>;
}

/**
 * DIVYADHANU — Single authoritative legendary celestial recurve bow.
 * On pedestal: hovers gently above SacredPedestal with subtle breathing levitation.
 * During acquisition/gameplay: transform is controlled directly by WeaponAcquisition / BowEquipment
 * so ZERO duplicate bow meshes are ever created.
 */
export const DivineBow = forwardRef<THREE.Group | null, DivineBowProps>(function DivineBow(
  {
    maxAnisotropy = 8,
    awakeningRef,
    standalone = false,
    drawAmount = 0,
    disableEffects = false,
    boundsRef,
  },
  forwardedRef,
) {
  const bowGroupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const materials = useMemo(() => getWeaponMaterials(maxAnisotropy), [maxAnisotropy]);

  useImperativeHandle(forwardedRef, () => bowGroupRef.current as THREE.Group, []);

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

    const gs = useGameStore.getState();
    const onPedestal =
      !gs.bowAcquired &&
      gs.gameState !== 'WEAPON_ACQUISITION_CINEMATIC' &&
      weaponManager.state.socket === 'PEDESTAL' &&
      !weaponManager.state.inFlight;

    if (!onPedestal) return;

    const rise = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.bowRise, 0, 1) : 0;
    const pulse = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.crystalGlow, 0, 1) : 0;

    // Ensure clean pedestal XZ and scale when returned to main menu or restarted chapter
    group.position.x = SCENE_LAYOUT.pedestalPos[0];
    group.position.z = SCENE_LAYOUT.pedestalPos[2];
    const hoverY =
      Math.sin(t * 0.95) * 0.032 + rise * DIVINE_WEAPON_IDENTITY.awakeningRiseMeters;
    group.position.y = SCENE_LAYOUT.bowBaseY + hoverY;
    group.scale.setScalar(1);

    // Keep the regal 3/4 profile facing the main menu camera (NO 360° spinning!)
    group.rotation.y = 0.42 + Math.sin(t * 0.34) * 0.14 + pulse * 0.04;
    group.rotation.z = 0.09 + Math.sin(t * 0.58) * 0.022;
    group.rotation.x = Math.sin(t * 0.42) * 0.015;

    if (boundsRef) {
      group.updateWorldMatrix(true, false);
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
});
