import { useCallback, useRef } from 'react';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { AwakeningState } from '../config/astraConfig';
import { useGameStore } from '../stores/gameStore';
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

interface GameplaySceneProps {
  mouseSensitivity: number;
  cameraShakeIntensity: number;
  maxAnisotropy?: number;
  awakeningRef: React.MutableRefObject<AwakeningState>;
}

/**
 * Self-contained Rapier physics gameplay root for Chapter I — The Forgotten Temple.
 */
export function GameplayScene({
  mouseSensitivity,
  cameraShakeIntensity,
  maxAnisotropy = 8,
  awakeningRef,
}: GameplaySceneProps) {
  const gameState = useGameStore((s) => s.gameState);
  const showColliders = useGameStore((s) => s.showColliders);

  const playerPosRef = useRef(new THREE.Vector3(...TEMPLE_SPAWN.position));
  const playerColliderRef = useRef<unknown>(null);
  const isCrouchingRef = useRef(false);
  const isSprintingRef = useRef(false);
  const interactRequestRef = useRef(false);
  const visualGetterRef = useRef<() => PlayerVisualHandle | null>(() => null);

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

  const getFootIKDebug = useCallback(() => visualGetterRef.current()?.getFootIKDebug() ?? null, []);

  const physicsPaused =
    gameState === 'PAUSED' || gameState === 'SETTINGS' || gameState === 'CHAPTER_INTRO';

  return (
    <group name="gameplay_chapter_1">
      <ForgottenTemple maxAnisotropy={maxAnisotropy} />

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
          playerColliderRef={playerColliderRef}
          isCrouchingRef={isCrouchingRef}
          isSprintingRef={isSprintingRef}
          traversalDebugRef={traversalDebugRef}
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
        />
        <DebugVisualizer
          getFootIKDebug={getFootIKDebug}
          traversalDebugRef={traversalDebugRef}
          cameraRayDebugRef={cameraRayDebugRef}
        />
      </Physics>
    </group>
  );
}
