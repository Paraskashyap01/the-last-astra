import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { damp } from '../utils/webgl';

interface CinematicCameraProps {
  mouseSensitivity: number;
  isTransitioning: boolean;
  isChapterIntro?: boolean;
  awakeningRef?: React.MutableRefObject<AwakeningState>;
  bowBoundsRef?: React.MutableRefObject<THREE.Box3>;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _currentTarget = new THREE.Vector3(...SCENE_LAYOUT.cameraIntroStartTarget);
const _boxCenter = new THREE.Vector3();
const _boxSize = new THREE.Vector3();

/**
 * Controlled cinematic perspective camera:
 * - Slow introductory dolly into the main menu framing
 * - Gentle organic breathing drift & mouse parallax
 * - Dynamic Box3 + FOV close-up calculation for DIVYADHANU ensuring >= 12% vertical
 *   margin above & below both bow tips across every screen aspect ratio
 * - Subtle controlled cinematic shake during the awakening surge (4-6s)
 */
export function CinematicCamera({
  mouseSensitivity,
  isTransitioning,
  isChapterIntro = false,
  awakeningRef,
  bowBoundsRef,
}: CinematicCameraProps) {
  const { camera } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const introProgress = useRef(0);
  const zoomFallbackRef = useRef(0);
  const timeRef = useRef(0);

  useEffect(() => {
    camera.position.set(...SCENE_LAYOUT.cameraIntroStartPos);
    _currentTarget.set(...SCENE_LAYOUT.cameraIntroStartTarget);
    camera.lookAt(_currentTarget);

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [camera]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;

    // Smooth intro settle over ~3.2s
    if (introProgress.current < 1) {
      introProgress.current = Math.min(1, introProgress.current + dt * 0.34);
    }
    const introEase = 1 - Math.pow(1 - introProgress.current, 3);

    const basePosX = THREE.MathUtils.lerp(
      SCENE_LAYOUT.cameraIntroStartPos[0],
      SCENE_LAYOUT.cameraMenuPos[0],
      introEase,
    );
    const basePosY = THREE.MathUtils.lerp(
      SCENE_LAYOUT.cameraIntroStartPos[1],
      SCENE_LAYOUT.cameraMenuPos[1],
      introEase,
    );
    const basePosZ = THREE.MathUtils.lerp(
      SCENE_LAYOUT.cameraIntroStartPos[2],
      SCENE_LAYOUT.cameraMenuPos[2],
      introEase,
    );

    const baseTgtX = THREE.MathUtils.lerp(
      SCENE_LAYOUT.cameraIntroStartTarget[0],
      SCENE_LAYOUT.cameraMenuTarget[0],
      introEase,
    );
    const baseTgtY = THREE.MathUtils.lerp(
      SCENE_LAYOUT.cameraIntroStartTarget[1],
      SCENE_LAYOUT.cameraMenuTarget[1],
      introEase,
    );
    const baseTgtZ = THREE.MathUtils.lerp(
      SCENE_LAYOUT.cameraIntroStartTarget[2],
      SCENE_LAYOUT.cameraMenuTarget[2],
      introEase,
    );

    const activeZoom = isTransitioning || isChapterIntro;
    const pFactor = activeZoom ? 0.04 : 1.0;
    const swayX = Math.sin(t * 0.28) * 0.14 + pointerRef.current.x * 0.36 * mouseSensitivity * pFactor;
    const swayY = Math.cos(t * 0.34) * 0.06 - pointerRef.current.y * 0.14 * mouseSensitivity * pFactor;
    const swayZ = Math.sin(t * 0.18) * 0.1;

    // Use WeaponAwakening curve when active, otherwise damp cleanly back to 0 on Return to Menu
    let zEase = 0;
    if (awakeningRef && (isTransitioning || isChapterIntro)) {
      zEase = THREE.MathUtils.clamp(awakeningRef.current.cameraProgress, 0, 1);
      zoomFallbackRef.current = zEase;
    } else if (activeZoom) {
      zoomFallbackRef.current = Math.min(1, zoomFallbackRef.current + dt * 0.3);
      zEase = zoomFallbackRef.current * zoomFallbackRef.current * (3 - 2 * zoomFallbackRef.current);
    } else {
      zoomFallbackRef.current = Math.max(0, zoomFallbackRef.current - dt * 1.45);
      zEase = zoomFallbackRef.current * zoomFallbackRef.current * (3 - 2 * zoomFallbackRef.current);
    }

    // Dynamic bounding-box framing math guaranteeing full weapon visibility (>=12% vertical margin)
    const pCam = camera as THREE.PerspectiveCamera;
    const fovRad = THREE.MathUtils.degToRad(pCam.fov || 44);
    const aspect = Math.max(0.5, pCam.aspect || 16 / 9);
    const tanHalfV = Math.max(0.2, Math.tan(fovRad * 0.5));
    const tanHalfH = tanHalfV * aspect;

    let closePosX: number = SCENE_LAYOUT.cameraZoomPos[0];
    let closePosY: number = SCENE_LAYOUT.cameraZoomPos[1];
    let closePosZ: number = SCENE_LAYOUT.cameraZoomPos[2];
    let closeTgtX: number = SCENE_LAYOUT.cameraZoomTarget[0];
    let closeTgtY: number = SCENE_LAYOUT.cameraZoomTarget[1];
    let closeTgtZ: number = SCENE_LAYOUT.cameraZoomTarget[2];

    if (bowBoundsRef && !bowBoundsRef.current.isEmpty()) {
      bowBoundsRef.current.getCenter(_boxCenter);
      bowBoundsRef.current.getSize(_boxSize);
      // Target weapon height to occupy at most 72% of vertical frame (14% margin top & bottom)
      const safeHalfH = Math.max(0.95, _boxSize.y * 0.5);
      const safeHalfW = Math.max(0.58, _boxSize.x * 0.55);
      const distForV = (safeHalfH / 0.72) / tanHalfV;
      const distForH = (safeHalfW / 0.6) / tanHalfH;
      const dist = Math.max(distForV, distForH) + _boxSize.z * 0.5;
      // Subtle heroic 3/4 angle staying completely clear of Veer on the right and pillars on left
      const azimuth = -0.14;
      closeTgtX = _boxCenter.x;
      closeTgtY = _boxCenter.y;
      closeTgtZ = _boxCenter.z;
      closePosX = closeTgtX + Math.sin(azimuth) * dist;
      closePosY = closeTgtY - 0.08;
      closePosZ = closeTgtZ + Math.cos(azimuth) * dist;
    }

    // Subtle cinematic camera shake during awakening surge (4-6s)
    const shakeAmp = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.cameraShake, 0, 1) * 0.022 : 0;
    const shakeX = Math.sin(t * 34.7) * shakeAmp;
    const shakeY = Math.cos(t * 41.3) * shakeAmp * 0.75;

    _desiredPos.set(
      THREE.MathUtils.lerp(basePosX + swayX, closePosX, zEase) + shakeX,
      THREE.MathUtils.lerp(basePosY + swayY, closePosY, zEase) + shakeY,
      THREE.MathUtils.lerp(basePosZ + swayZ, closePosZ, zEase),
    );

    _desiredTarget.set(
      THREE.MathUtils.lerp(baseTgtX + swayX * 0.22, closeTgtX, zEase),
      THREE.MathUtils.lerp(baseTgtY + swayY * 0.18, closeTgtY, zEase),
      THREE.MathUtils.lerp(baseTgtZ, closeTgtZ, zEase),
    );

    const lambda = activeZoom ? 2.4 : 3.6;
    camera.position.x = damp(camera.position.x, _desiredPos.x, lambda, dt);
    camera.position.y = damp(camera.position.y, _desiredPos.y, lambda, dt);
    camera.position.z = damp(camera.position.z, _desiredPos.z, lambda, dt);

    _currentTarget.x = damp(_currentTarget.x, _desiredTarget.x, lambda, dt);
    _currentTarget.y = damp(_currentTarget.y, _desiredTarget.y, lambda, dt);
    _currentTarget.z = damp(_currentTarget.z, _desiredTarget.z, lambda, dt);

    camera.lookAt(_currentTarget);
  });

  return null;
}
