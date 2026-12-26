import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { useGameStore } from '../stores/gameStore';
import { playerAudio } from '../audio/PlayerAudio';
import { damp } from '../utils/webgl';

interface InteractionManagerProps {
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  playerColliderRef: React.MutableRefObject<unknown>;
  awakeningRef: React.MutableRefObject<AwakeningState>;
  interactRequestRef: React.MutableRefObject<boolean>;
}

const INTERACT_RANGE = 3.25; // ~2.1m clear of the 1.15m pedestal base radius!
const _bowTarget = new THREE.Vector3(
  SCENE_LAYOUT.pedestalPos[0],
  SCENE_LAYOUT.pedestalPos[1] + 1.45,
  SCENE_LAYOUT.pedestalPos[2],
);
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();

/**
 * Checks proximity & line-of-sight to DIVYADHANU (never triggers through walls).
 * Handles [E] interaction trigger, crystal glow surge, and objective progression.
 */
export function InteractionManager({
  playerPosRef,
  playerColliderRef,
  awakeningRef,
  interactRequestRef,
}: InteractionManagerProps) {
  const { world, rapier } = useRapier();
  const surgeRef = useRef(0);
  const lastTargetRef = useRef<'divyadhanu' | null>(null);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const gs = useGameStore.getState();

    // Smoothly elevate crystal energy & mandala glow while examining DIVYADHANU
    const targetSurge =
      gs.gameState === 'INTERACTION' ? 1.0 : gs.bowExamined ? 0.32 : 0.08;
    surgeRef.current = damp(surgeRef.current, targetSurge, 3.2, dt);

    awakeningRef.current.crystalGlow = Math.max(awakeningRef.current.crystalGlow * 0.96, surgeRef.current);
    awakeningRef.current.mandalaGlow = Math.max(0.18, surgeRef.current * 0.85);
    awakeningRef.current.limbEnergy = Math.max(0.12, surgeRef.current * 0.72);
    awakeningRef.current.stringIntensity = Math.max(0.15, surgeRef.current * 0.78);
    awakeningRef.current.pedestalProgress = gs.bowExamined ? 1.0 : Math.max(0.25, surgeRef.current);

    if (gs.gameState !== 'GAMEPLAY') {
      interactRequestRef.current = false;
      return;
    }

    // Distance check to DIVYADHANU pedestal center
    const dx = playerPosRef.current.x - SCENE_LAYOUT.pedestalPos[0];
    const dz = playerPosRef.current.z - SCENE_LAYOUT.pedestalPos[2];
    const dist = Math.hypot(dx, dz);

    let canInteract = false;
    if (dist <= INTERACT_RANGE) {
      // LOS check from player chest height toward pedestal crystal (prevent through-wall interact)
      _origin.set(playerPosRef.current.x, playerPosRef.current.y + 1.25, playerPosRef.current.z);
      _dir.subVectors(_bowTarget, _origin);
      const len = _dir.length();
      if (len > 0.05) {
        _dir.multiplyScalar(1 / len);
        const ray = new rapier.Ray(
          { x: _origin.x, y: _origin.y, z: _origin.z },
          { x: _dir.x, y: _dir.y, z: _dir.z },
        );
        const hit = world.castRay(ray, Math.max(0.1, len - 1.28), true, undefined, undefined, playerColliderRef.current as never);
        // Only clear if no opaque wall stands between player and pedestal rim
        canInteract = !hit;
      }
    }

    const nextTarget: 'divyadhanu' | null = canInteract ? 'divyadhanu' : null;
    if (nextTarget !== lastTargetRef.current) {
      lastTargetRef.current = nextTarget;
      gs.setInteractionTarget(nextTarget);
    }

    if (interactRequestRef.current) {
      interactRequestRef.current = false;
      if (canInteract) {
        gs.markTutorialStep('interacted');
        gs.beginInteraction('divyadhanu');
        playerAudio.playBowExamineChime();
      }
    }
  });

  return null;
}
