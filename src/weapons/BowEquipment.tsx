import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../stores/gameStore';
import { playerAudio } from '../audio/PlayerAudio';
import { weaponManager } from './WeaponManager';
import { attachBowToSocketSmooth, resolveSocketWorldTransform } from './WeaponAttachment';
import { PlayerVisualHandle } from '../player/Player';
import { damp } from '../utils/webgl';

interface BowEquipmentProps {
  bowRef: React.MutableRefObject<THREE.Group | null>;
  getPlayerVisual: () => PlayerVisualHandle | null;
}

const EQUIP_DURATION = 0.72;
const EQUIP_SWAP_TIME = 0.34;
const STOW_DURATION = 0.68;
const STOW_SWAP_TIME = 0.36;

const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = { value: 0.78 };

/**
 * Runtime weapon equipment controller synchronizing the single authoritative DIVYADHANU
 * group with Veer's skeleton sockets during gameplay, equip/stow reach transitions,
 * and post-acquisition idle animations.
 */
export function BowEquipment({ bowRef, getPlayerVisual }: BowEquipmentProps) {
  const prevStateRef = useRef(useGameStore.getState().gameState);

  // Listen to store changes (e.g. Continue from save or Restart chapter)
  useEffect(() => {
    const syncFromStore = () => {
      const gs = useGameStore.getState();
      if (!gs.bowAcquired) {
        if (weaponManager.state.acquired || gs.gameState === 'MAIN_MENU') {
          weaponManager.resetToPedestal();
        }
      } else if (gs.gameState === 'GAMEPLAY' || gs.gameState === 'PAUSED') {
        if (!weaponManager.state.acquired) {
          weaponManager.setAcquiredSocket(
            gs.equippedWeapon === 'divyadhanu_back' ? 'BACK' : 'LEFT_HAND',
          );
        }
      }
    };
    syncFromStore();
    return useGameStore.subscribe(syncFromStore);
  }, []);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const gs = useGameStore.getState();
    const bow = bowRef.current;
    const visual = getPlayerVisual();
    prevStateRef.current = gs.gameState;

    if (!bow || !gs.bowAcquired) return;
    if (gs.gameState === 'WEAPON_ACQUISITION_CINEMATIC') return;

    const wm = weaponManager.state;
    const sockets = visual?.getSockets() ?? null;

    // Advance animated equip/stow reach transitions (swaps socket mid-reach!)
    if (wm.transitionMode !== 'none' && gs.gameState === 'GAMEPLAY') {
      wm.transitionElapsed += dt;
      if (wm.transitionMode === 'equipping') {
        if (!wm.transitionSwapped && wm.transitionElapsed >= EQUIP_SWAP_TIME) {
          wm.transitionSwapped = true;
          wm.socket = 'LEFT_HAND';
          gs.setEquippedWeapon('divyadhanu_hand');
          playerAudio.playBowEquipChime();
        }
        if (wm.transitionElapsed >= EQUIP_DURATION) {
          wm.transitionMode = 'none';
          wm.transitionElapsed = 0;
          wm.transitionSwapped = false;
        }
      } else if (wm.transitionMode === 'stowing') {
        if (!wm.transitionSwapped && wm.transitionElapsed >= STOW_SWAP_TIME) {
          wm.transitionSwapped = true;
          wm.socket = 'BACK';
          gs.setEquippedWeapon('divyadhanu_back');
          playerAudio.playBowStowSound();
        }
        if (wm.transitionElapsed >= STOW_DURATION) {
          wm.transitionMode = 'none';
          wm.transitionElapsed = 0;
          wm.transitionSwapped = false;
        }
      }
    }

    // Smooth upper-body armed pose blend & grip fingers
    const wantArmed = wm.socket === 'LEFT_HAND' && wm.transitionMode !== 'stowing';
    wm.armedPoseBlend = damp(wm.armedPoseBlend, wantArmed ? 1 : 0, 8.5, dt);
    wm.leftHandGrip = damp(wm.leftHandGrip, wm.socket === 'LEFT_HAND' ? 1 : 0, 12.0, dt);

    // Apply authoritative socket transform to the single bow instance
    if (sockets) {
      if (wm.transitionMode === 'none') {
        attachBowToSocketSmooth(bow, sockets, wm.socket, 1.0);
      } else {
        // Smooth follow during the hand-reach transition
        const ok = resolveSocketWorldTransform(sockets, wm.socket, _tmpPos, _tmpQuat, _tmpScale);
        if (ok) {
          bow.position.lerp(_tmpPos, 1 - Math.exp(-18 * dt));
          bow.quaternion.slerp(_tmpQuat, 1 - Math.exp(-18 * dt));
          bow.scale.setScalar(THREE.MathUtils.lerp(bow.scale.x, _tmpScale.value, 1 - Math.exp(-16 * dt)));
        }
      }
    }
  });

  return null;
}
