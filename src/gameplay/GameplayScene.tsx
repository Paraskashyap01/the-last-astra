import { useCallback, useRef } from 'react';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { AwakeningState } from '../config/astraConfig';
import { useGameStore } from '../stores/gameStore';
import { SubtitleLanguage } from '../types/game';
import { TEMPLE_SPAWN } from '../levels/SpawnPoints';
import { ForgottenTemple } from '../levels/ForgottenTemple';
import { TempleColliders } from '../levels/TempleColliders';
import { CAMERA_SETTINGS } from '../camera/CameraSettings';
import { ThirdPersonCamera, ThirdPersonCameraRig } from '../camera/ThirdPersonCamera';
import { PlayerController } from '../player/PlayerController';
import { PlayerVisualHandle } from '../player/Player';
import { CameraRayDebugState, DebugVisualizer } from '../player/DebugVisualizer';
import { TraversalDebugState } from '../player/TraversalSystem';
import { InteractionManager } from '../interactions/InteractionManager';
import { BowEquipment } from '../weapons/BowEquipment';
import { WeaponAcquisition } from '../cinematics/WeaponAcquisition';
import { EnergyConnection } from '../effects/EnergyConnection';
import { DivineShockwave } from '../effects/DivineShockwave';
import { LevitatingDebris } from '../effects/LevitatingDebris';

interface GameplaySceneProps {
  bowRef: React.MutableRefObject<THREE.Group | null>;
  mouseSensitivity: number;
  cameraShakeIntensity: number;
  reducedFlash: boolean;
  subtitleLanguage: SubtitleLanguage;
  maxAnisotropy?: number;
  awakeningRef: React.MutableRefObject<AwakeningState>;
}

/**
 * Self-contained Rapier physics gameplay root for Chapter I — The Forgotten Temple.
 */
export function GameplayScene({
  bowRef,
  mouseSensitivity,
  cameraShakeIntensity,
  reducedFlash,
  subtitleLanguage,
  maxAnisotropy = 8,
  awakeningRef,
}: GameplaySceneProps) {
  const gameState = useGameStore((s) => s.gameState);
  const showColliders = useGameStore((s) => s.showColliders);

  const playerPosRef = useRef(new THREE.Vector3(...TEMPLE_SPAWN.position));
  const playerYawRef = useRef<number>(TEMPLE_SPAWN.playerYaw);
  const playerColliderRef = useRef<unknown>(null);
  const isCrouchingRef = useRef(false);
  const isSprintingRef = useRef(false);
  const groundedRef = useRef(true);
  const interactRequestRef = useRef(false);
  const interactHeldRef = useRef(false);
  const visualGetterRef = useRef<() => PlayerVisualHandle | null>(() => null);
  const syncBodyFnRef = useRef<((pos: THREE.Vector3, yaw: number) => void) | null>(null);

  const connectionRef = useRef({
    active: false,
    intensity: 0,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
  });

  const shockwaveRef = useRef({
    active: false,
    progress: 0,
    origin: new THREE.Vector3(),
    reducedFlash,
  });

  const traversalDebugRef = useRef<TraversalDebugState>({
    active: false,
    kind: null,
    waistOrigin: new THREE.Vector3(),
    waistHit: null,
    downOrigin: new THREE.Vector3(),
    downHit: null,
    destination: null,
  });

  const cameraRayDebugRef = useRef<CameraRayDebugState>({
    origin: new THREE.Vector3(),
    end: new THREE.Vector3(),
    collided: false,
  });

  const cameraRigRef = useRef<ThirdPersonCameraRig>({
    yaw: TEMPLE_SPAWN.cameraYaw,
    pitch: TEMPLE_SPAWN.cameraPitch,
    distance: CAMERA_SETTINGS.defaultDistance,
    smoothTarget: new THREE.Vector3(
      TEMPLE_SPAWN.position[0],
      TEMPLE_SPAWN.position[1] + CAMERA_SETTINGS.targetHeightStand,
      TEMPLE_SPAWN.position[2],
    ),
    currentDist: CAMERA_SETTINGS.defaultDistance,
    landDip: 0,
    shoulderSide: 1,
    currentShoulder: CAMERA_SETTINGS.shoulderOffset,
    shakeTrauma: 0,
  });

  const handleInteractRequest = useCallback(() => {
    interactRequestRef.current = true;
  }, []);

  const handleVisualReady = useCallback((getter: () => PlayerVisualHandle | null) => {
    visualGetterRef.current = getter;
  }, []);

  const handleRegisterSyncBody = useCallback((fn: (pos: THREE.Vector3, yaw: number) => void) => {
    syncBodyFnRef.current = fn;
  }, []);

  const handleRequestSyncBody = useCallback((pos: THREE.Vector3, yaw: number) => {
    syncBodyFnRef.current?.(pos, yaw);
  }, []);

  const getPlayerVisual = useCallback(() => visualGetterRef.current(), []);
  const getFootIKDebug = useCallback(() => visualGetterRef.current()?.getFootIKDebug() ?? null, []);

  const physicsPaused =
    gameState === 'PAUSED' ||
    gameState === 'SETTINGS' ||
    gameState === 'CHAPTER_INTRO' ||
    gameState === 'WEAPON_ACQUISITION_CINEMATIC';

  return (
    <group name="gameplay_chapter_1">
      <ForgottenTemple maxAnisotropy={maxAnisotropy} awakeningRef={awakeningRef} />

      <Physics
        timeStep={1 / 60}
        gravity={[0, -9.81, 0]}
        paused={physicsPaused}
        debug={showColliders}
      >
        <TempleColliders />
        <PlayerController
          mouseSensitivity={mouseSensitivity}
          maxAnisotropy={maxAnisotropy}
          cameraRigRef={cameraRigRef}
          playerPosRef={playerPosRef}
          playerYawRef={playerYawRef}
          playerColliderRef={playerColliderRef}
          isCrouchingRef={isCrouchingRef}
          isSprintingRef={isSprintingRef}
          interactHeldRef={interactHeldRef}
          groundedOutRef={groundedRef}
          traversalDebugRef={traversalDebugRef}
          onRegisterSyncBody={handleRegisterSyncBody}
          onPlayerVisualReady={handleVisualReady}
          onInteractRequest={handleInteractRequest}
        />
        <ThirdPersonCamera
          rigRef={cameraRigRef}
          playerPosRef={playerPosRef}
          playerColliderRef={playerColliderRef}
          isCrouchingRef={isCrouchingRef}
          isSprintingRef={isSprintingRef}
          cameraShakeIntensity={cameraShakeIntensity}
          cameraRayDebugRef={cameraRayDebugRef}
        />
        <InteractionManager
          playerPosRef={playerPosRef}
          playerColliderRef={playerColliderRef}
          awakeningRef={awakeningRef}
          interactRequestRef={interactRequestRef}
          interactHeldRef={interactHeldRef}
          groundedRef={groundedRef}
        />
        <DebugVisualizer
          getFootIKDebug={getFootIKDebug}
          traversalDebugRef={traversalDebugRef}
          cameraRayDebugRef={cameraRayDebugRef}
        />
      </Physics>

      {/* Single-bow runtime socket controller & Phase 2.2 cinematic */}
      <BowEquipment bowRef={bowRef} getPlayerVisual={getPlayerVisual} />
      <WeaponAcquisition
        bowRef={bowRef}
        playerPosRef={playerPosRef}
        playerYawRef={playerYawRef}
        getPlayerVisual={getPlayerVisual}
        awakeningRef={awakeningRef}
        connectionRef={connectionRef}
        shockwaveRef={shockwaveRef}
        cameraShakeIntensity={cameraShakeIntensity}
        reducedFlash={reducedFlash}
        subtitleLanguage={subtitleLanguage}
        onRequestSyncBody={handleRequestSyncBody}
      />

      {/* Cinematic supernatural VFX */}
      <EnergyConnection connectionRef={connectionRef} />
      <DivineShockwave shockwaveRef={shockwaveRef} />
      <LevitatingDebris maxAnisotropy={maxAnisotropy} awakeningRef={awakeningRef} />
    </group>
  );
}

