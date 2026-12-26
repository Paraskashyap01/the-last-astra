import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { HOLD_INTERACT_DURATION } from '../config/AcquisitionTimeline';
import { AwakeningState } from '../config/astraConfig';
import { InteractionTargetId, useGameStore } from '../stores/gameStore';
import { playerAudio } from '../audio/PlayerAudio';
import { soundEngine } from '../audio/SoundEngine';
import { damp } from '../utils/webgl';

export const SEALED_GATE_POS = [0.45, -1.31, -21.15] as const;

interface InteractionManagerProps {
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  playerColliderRef: React.MutableRefObject<unknown>;
  awakeningRef: React.MutableRefObject<AwakeningState>;
  interactRequestRef: React.MutableRefObject<boolean>;
  interactHeldRef: React.MutableRefObject<boolean>;
  groundedRef: React.MutableRefObject<boolean>;
}

const INTERACT_RANGE = 3.25; // ~2.1m clear of the 1.15m pedestal base radius
const SEALED_GATE_RANGE = 4.25; // comfortably reachable in front of the North offering altar
const _bowTarget = new THREE.Vector3(
  SCENE_LAYOUT.pedestalPos[0],
  SCENE_LAYOUT.pedestalPos[1] + 1.45,
  SCENE_LAYOUT.pedestalPos[2],
);
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();

/**
 * Checks proximity & line-of-sight to DIVYADHANU (10m / 6m / 3.25m tiers)
 * and the awakened North Sealed Ancient Gate after bow acquisition.
 * Handles:
 * - Press [E] to examine DIVYADHANU lore modal
 * - Hold [E] for 1.5s while grounded + in range + LOS to trigger acquisition cinematic
 * - Press [E] near the awakened North doorway to inspect the sealed gate
 */
export function InteractionManager({
  playerPosRef,
  playerColliderRef,
  awakeningRef,
  interactRequestRef,
  interactHeldRef,
  groundedRef,
}: InteractionManagerProps) {
  const { world, rapier } = useRapier();
  const surgeRef = useRef(0);
  const holdTimerRef = useRef(0);
  const lastTargetRef = useRef<InteractionTargetId>(null);
  const lastProxRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const gs = useGameStore.getState();
    const aw = awakeningRef.current;

    // During acquisition cinematic let WeaponAcquisition drive all awakening/audio values exclusively
    if (gs.gameState === 'WEAPON_ACQUISITION_CINEMATIC') {
      interactRequestRef.current = false;
      holdTimerRef.current = 0;
      return;
    }

    // Post-acquisition permanent temple state (dimmed pedestal/mandala, glowing carvings/gate, stronger wind)
    if (gs.bowAcquired) {
      aw.bowDetached = true;
      aw.crystalGlow = damp(aw.crystalGlow, 0.08, 3.0, dt);
      aw.mandalaGlow = damp(aw.mandalaGlow, 0.22, 2.5, dt);
      aw.limbEnergy = damp(aw.limbEnergy, 0.14, 3.0, dt);
      aw.stringIntensity = damp(aw.stringIntensity, 0.14, 3.0, dt);
      aw.pedestalProgress = damp(aw.pedestalProgress, 0.12, 2.5, dt);
      aw.particleInwardPull = damp(aw.particleInwardPull, 0, 4.0, dt);
      aw.sealedGateGlow = damp(
        aw.sealedGateGlow,
        gs.environmentFlags.sealedGateAwakened ? 1.0 : 0,
        2.5,
        dt,
      );
      aw.postWindBoost = damp(
        aw.postWindBoost,
        gs.environmentFlags.windStrengthened ? 1.0 : 0,
        2.0,
        dt,
      );
      aw.proximityFactor = 0;
      soundEngine.setProximityHum(0);
      soundEngine.setWindLevel(gs.environmentFlags.windStrengthened ? 1.38 : 1.0);

      if (gs.claimHoldProgress !== 0) gs.setClaimHoldProgress(0);
      holdTimerRef.current = 0;

      if (gs.gameState !== 'GAMEPLAY') {
        interactRequestRef.current = false;
        return;
      }

      // Check proximity to awakened North Sealed Gate
      const gx = playerPosRef.current.x - SEALED_GATE_POS[0];
      const gz = playerPosRef.current.z - SEALED_GATE_POS[2];
      const gateDist = Math.hypot(gx, gz);
      const nearGate = gateDist <= SEALED_GATE_RANGE && !gs.gateMessageVisible;
      const nextTarget: InteractionTargetId = nearGate ? 'sealed_gate' : null;
      if (nextTarget !== lastTargetRef.current) {
        lastTargetRef.current = nextTarget;
        gs.setInteractionTarget(nextTarget);
      }

      if (interactRequestRef.current) {
        interactRequestRef.current = false;
        if (gs.gateMessageVisible) {
          gs.setGateMessageVisible(false);
        } else if (nearGate) {
          gs.beginInteraction('sealed_gate');
          playerAudio.playBowExamineChime();
        }
      }
      return;
    }

    // Distance to DIVYADHANU pedestal center
    const dx = playerPosRef.current.x - SCENE_LAYOUT.pedestalPos[0];
    const dz = playerPosRef.current.z - SCENE_LAYOUT.pedestalPos[2];
    const dist = Math.hypot(dx, dz);

    // Proximity tiers: 10m subtle resonance, 6m strong pull, 3.25m interactable
    const prox10 = gs.gameState === 'GAMEPLAY' ? THREE.MathUtils.clamp((10.0 - dist) / 4.0, 0, 1) : 0;
    const prox6 = gs.gameState === 'GAMEPLAY' ? THREE.MathUtils.clamp((6.0 - dist) / 3.0, 0, 1) : 0;
    lastProxRef.current = damp(lastProxRef.current, Math.max(prox10 * 0.45, prox6), 3.6, dt);

    // Smoothly elevate crystal energy & mandala glow while approaching/examining DIVYADHANU
    const targetSurge =
      gs.gameState === 'INTERACTION'
        ? 1.0
        : gs.bowExamined
          ? Math.max(0.36, 0.36 + prox6 * 0.48 + gs.claimHoldProgress * 0.45)
          : Math.max(0.08, prox10 * 0.25 + prox6 * 0.42);
    surgeRef.current = damp(surgeRef.current, targetSurge, 3.2, dt);

    aw.bowDetached = false;
    aw.proximityFactor = lastProxRef.current;
    aw.crystalGlow = Math.max(aw.crystalGlow * 0.96, surgeRef.current);
    aw.mandalaGlow = Math.max(0.18, surgeRef.current * 0.85 + prox6 * 0.28);
    aw.limbEnergy = Math.max(0.12, surgeRef.current * 0.72 + prox6 * 0.2);
    aw.stringIntensity = Math.max(0.15, surgeRef.current * 0.78);
    aw.particleInwardPull = Math.max(aw.particleInwardPull * 0.92, prox6 * 0.65 + gs.claimHoldProgress * 0.4);
    aw.pedestalProgress = gs.bowExamined ? 1.0 : Math.max(0.25, surgeRef.current);

    if (gs.gameState === 'GAMEPLAY') {
      soundEngine.setProximityHum(THREE.MathUtils.clamp(prox10 * 0.45 + prox6 * 0.55 + gs.claimHoldProgress * 0.4, 0, 1));
    } else {
      soundEngine.setProximityHum(0);
    }

    if (gs.gameState !== 'GAMEPLAY') {
      interactRequestRef.current = false;
      holdTimerRef.current = 0;
      if (gs.claimHoldProgress !== 0) gs.setClaimHoldProgress(0);
      return;
    }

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
        const hit = world.castRay(
          ray,
          Math.max(0.1, len - 1.28),
          true,
          undefined,
          undefined,
          playerColliderRef.current as never,
        );
        canInteract = !hit;
      }
    }

    const nextTarget: InteractionTargetId = canInteract ? 'divyadhanu' : null;
    if (nextTarget !== lastTargetRef.current) {
      lastTargetRef.current = nextTarget;
      gs.setInteractionTarget(nextTarget);
    }

    if (!gs.bowExamined) {
      // Before examination: single [E] press opens lore overlay
      holdTimerRef.current = 0;
      if (gs.claimHoldProgress !== 0) gs.setClaimHoldProgress(0);
      if (interactRequestRef.current) {
        interactRequestRef.current = false;
        if (canInteract) {
          gs.markTutorialStep('interacted');
          gs.beginInteraction('divyadhanu');
          playerAudio.playBowExamineChime();
        }
      }
    } else {
      // After examination: hold [E] for 1.5s while grounded + in range + LOS to claim DIVYADHANU
      interactRequestRef.current = false;
      const canHoldClaim = canInteract && groundedRef.current && interactHeldRef.current;
      if (canHoldClaim) {
        holdTimerRef.current = Math.min(HOLD_INTERACT_DURATION, holdTimerRef.current + dt);
        const progress = holdTimerRef.current / HOLD_INTERACT_DURATION;
        gs.setClaimHoldProgress(progress);
        if (holdTimerRef.current >= HOLD_INTERACT_DURATION) {
          holdTimerRef.current = 0;
          gs.setClaimHoldProgress(0);
          soundEngine.setProximityHum(0);
          gs.startAcquisitionCinematic();
        }
      } else if (holdTimerRef.current > 0 || gs.claimHoldProgress !== 0) {
        holdTimerRef.current = 0;
        gs.setClaimHoldProgress(0);
      }
    }
  });

  return null;
}

