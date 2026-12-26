import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { useGameStore } from '../stores/gameStore';
import { damp } from '../utils/webgl';
import { CAMERA_SETTINGS } from './CameraSettings';
import { resolveCameraDistance } from './CameraCollision';
import { CameraRayDebugState } from '../player/DebugVisualizer';

export interface ThirdPersonCameraRig {
  yaw: number;
  pitch: number;
  distance: number;
  smoothTarget: THREE.Vector3;
  currentDist: number;
  landDip: number;
  /** +1 right shoulder, -1 left shoulder (toggled smoothly via V key) */
  shoulderSide: 1 | -1;
  currentShoulder: number;
  shakeTrauma: number;
}

interface ThirdPersonCameraProps {
  rigRef: React.MutableRefObject<ThirdPersonCameraRig>;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  playerColliderRef: React.MutableRefObject<unknown>;
  isCrouchingRef: React.MutableRefObject<boolean>;
  isSprintingRef: React.MutableRefObject<boolean>;
  cameraShakeIntensity: number;
  cameraRayDebugRef: React.MutableRefObject<CameraRayDebugState>;
}

const _target = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _right = new THREE.Vector3();
const _interactPos = new THREE.Vector3();
const _interactLook = new THREE.Vector3();

/**
 * Refined Phase 2.1 over-the-shoulder third-person camera:
 * - Default distance 3.3m, target height 1.45m, shoulder offset 0.5m
 * - FOV 60° normal -> 68° sprinting
 * - Smooth left/right shoulder switching via V key
 * - Multi-ray Rapier collision pull-in + optional F3 debug ray
 * - User-configurable cameraShakeIntensity (0 completely disables shake)
 */
export function ThirdPersonCamera({
  rigRef,
  playerPosRef,
  playerColliderRef,
  isCrouchingRef,
  isSprintingRef,
  cameraShakeIntensity,
  cameraRayDebugRef,
}: ThirdPersonCameraProps) {
  const { camera } = useThree();
  const { world, rapier } = useRapier();
  const lookTargetRef = useRef(new THREE.Vector3());
  const timeRef = useRef(0);
  const wasInCinematicRef = useRef(false);

  useEffect(() => {
    const pCam = camera as THREE.PerspectiveCamera;
    if (pCam.isPerspectiveCamera) {
      pCam.fov = CAMERA_SETTINGS.baseFov;
      pCam.updateProjectionMatrix();
    }
    const start = playerPosRef.current;
    rigRef.current.smoothTarget.set(start.x, start.y + CAMERA_SETTINGS.targetHeightStand, start.z);
    lookTargetRef.current.copy(rigRef.current.smoothTarget);
  }, [camera, playerPosRef, rigRef]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const gameState = useGameStore.getState().gameState;
    const rig = rigRef.current;
    const pCam = camera as THREE.PerspectiveCamera;

    // Yield entirely to Phase 2.2 CinematicCamera during WEAPON_ACQUISITION_CINEMATIC
    if (gameState === 'WEAPON_ACQUISITION_CINEMATIC') {
      wasInCinematicRef.current = true;
      return;
    }

    // Seamless handoff immediately after Shot 9 or skip
    if (wasInCinematicRef.current) {
      wasInCinematicRef.current = false;
      const pPos = playerPosRef.current;
      rig.yaw = 0;
      rig.pitch = 0.16;
      rig.distance = CAMERA_SETTINGS.defaultDistance;
      rig.currentDist = CAMERA_SETTINGS.defaultDistance;
      rig.shoulderSide = 1;
      rig.currentShoulder = CAMERA_SETTINGS.shoulderOffset;
      rig.smoothTarget.set(
        pPos.x + CAMERA_SETTINGS.shoulderOffset,
        pPos.y + CAMERA_SETTINGS.targetHeightStand,
        pPos.z,
      );
      lookTargetRef.current.copy(rig.smoothTarget);
    }

    // Gentle reverent focus on DIVYADHANU during bow examination
    if (gameState === 'INTERACTION') {
      const [bx, , bz] = SCENE_LAYOUT.pedestalPos;
      const by = SCENE_LAYOUT.bowBaseY;
      _interactLook.set(bx, by - 0.08, bz);
      _interactPos.set(bx - 0.45, by - 0.14, bz + 3.05);

      camera.position.x = damp(camera.position.x, _interactPos.x, 4.2, dt);
      camera.position.y = damp(camera.position.y, _interactPos.y, 4.2, dt);
      camera.position.z = damp(camera.position.z, _interactPos.z, 4.2, dt);

      lookTargetRef.current.x = damp(lookTargetRef.current.x, _interactLook.x, 5.2, dt);
      lookTargetRef.current.y = damp(lookTargetRef.current.y, _interactLook.y, 5.2, dt);
      lookTargetRef.current.z = damp(lookTargetRef.current.z, _interactLook.z, 5.2, dt);
      camera.lookAt(lookTargetRef.current);

      if (pCam.isPerspectiveCamera) {
        const nextFov = damp(pCam.fov, 48, 4.0, dt);
        if (Math.abs(nextFov - pCam.fov) > 0.01) {
          pCam.fov = nextFov;
          pCam.updateProjectionMatrix();
        }
      }
      return;
    }

    // Recover landing dip & shake trauma smoothly
    rig.landDip = damp(rig.landDip, 0, 8.5, dt);
    rig.shakeTrauma = Math.max(0, rig.shakeTrauma - dt * 2.8);

    // Smooth V-key left/right shoulder offset transition
    const desiredShoulder = rig.shoulderSide * CAMERA_SETTINGS.shoulderOffset;
    rig.currentShoulder = damp(rig.currentShoulder, desiredShoulder, CAMERA_SETTINGS.shoulderSmoothness, dt);

    const pPos = playerPosRef.current;
    const targetH = isCrouchingRef.current
      ? CAMERA_SETTINGS.targetHeightCrouch
      : CAMERA_SETTINGS.targetHeightStand;

    _right.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));

    _target.set(
      pPos.x + _right.x * rig.currentShoulder,
      pPos.y + targetH - rig.landDip * Math.max(0, Math.min(1, cameraShakeIntensity)),
      pPos.z + _right.z * rig.currentShoulder,
    );

    rig.smoothTarget.x = damp(rig.smoothTarget.x, _target.x, CAMERA_SETTINGS.followSmoothness, dt);
    rig.smoothTarget.y = damp(rig.smoothTarget.y, _target.y, CAMERA_SETTINGS.followSmoothness, dt);
    rig.smoothTarget.z = damp(rig.smoothTarget.z, _target.z, CAMERA_SETTINGS.followSmoothness, dt);

    const cosPitch = Math.cos(rig.pitch);
    const sinPitch = Math.sin(rig.pitch);
    const dirX = Math.sin(rig.yaw) * cosPitch;
    const dirY = sinPitch;
    const dirZ = Math.cos(rig.yaw) * cosPitch;

    _desiredPos.set(
      rig.smoothTarget.x + dirX * rig.distance,
      rig.smoothTarget.y + dirY * rig.distance,
      rig.smoothTarget.z + dirZ * rig.distance,
    );

    // Rapier multi-ray wall & ceiling collision pull-in
    const hitDist = resolveCameraDistance(
      world,
      rapier,
      rig.smoothTarget,
      _desiredPos,
      rig.distance,
      playerColliderRef.current,
    );

    const distLambda = hitDist < rig.currentDist ? 22.0 : CAMERA_SETTINGS.zoomSmoothness;
    rig.currentDist = damp(rig.currentDist, hitDist, distLambda, dt);

    // Optional trauma-based camera shake scaled by user setting (0 = disabled)
    let shakeX = 0;
    let shakeY = 0;
    if (cameraShakeIntensity > 0.01 && rig.shakeTrauma > 0.005) {
      const amp = rig.shakeTrauma * rig.shakeTrauma * 0.08 * cameraShakeIntensity;
      shakeX = Math.sin(timeRef.current * 47.3) * amp;
      shakeY = Math.cos(timeRef.current * 53.9) * amp * 0.7;
    }

    const finalX = rig.smoothTarget.x + dirX * rig.currentDist + shakeX;
    const finalY = Math.max(
      pPos.y + 0.35,
      rig.smoothTarget.y + dirY * rig.currentDist + shakeY,
    );
    const finalZ = rig.smoothTarget.z + dirZ * rig.currentDist;

    // Report debug ray
    cameraRayDebugRef.current.origin.copy(rig.smoothTarget);
    cameraRayDebugRef.current.end.set(finalX, finalY, finalZ);
    cameraRayDebugRef.current.collided = hitDist < rig.distance - 0.08;

    camera.position.set(finalX, finalY, finalZ);
    camera.lookAt(rig.smoothTarget);

    // Smooth sprint FOV transition (60° -> 68°)
    if (pCam.isPerspectiveCamera) {
      const targetFov = isSprintingRef.current
        ? CAMERA_SETTINGS.baseFov + CAMERA_SETTINGS.sprintFovBoost
        : CAMERA_SETTINGS.baseFov;
      const nextFov = damp(pCam.fov, targetFov, CAMERA_SETTINGS.fovSmoothness, dt);
      if (Math.abs(nextFov - pCam.fov) > 0.02) {
        pCam.fov = nextFov;
        pCam.updateProjectionMatrix();
      }
    }
  });

  return null;
}
