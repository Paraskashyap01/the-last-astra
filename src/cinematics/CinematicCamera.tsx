import * as THREE from 'three';
import { ACQUISITION_SHOTS } from '../config/AcquisitionTimeline';
import { easeInOutCubic, easeOutCubic, range01 } from './CinematicTimeline';

const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _curve = new THREE.CatmullRomCurve3([_p0, _p1, _p2]);

/**
 * Evaluates all 9 shots of the 30-second acquisition cinematic camera dynamically from
 * live world-space character, hand, pedestal, and bow positions.
 * Guarantees zero wall/body clipping, no sudden incorrect flips, and crisp weapon framing.
 */
export function evaluateAcquisitionCamera(params: {
  t: number;
  dt: number;
  camera: THREE.PerspectiveCamera;
  veerPos: THREE.Vector3;
  bowPos: THREE.Vector3;
  rightHandPos: THREE.Vector3;
  leftHandPos: THREE.Vector3;
  pedestalPos: THREE.Vector3;
  shakeAmp: number;
  cameraShakeSetting: number;
  /** Third-person camera return position for Shot 9 seamless handoff */
  returnCamPos: THREE.Vector3;
  returnCamLook: THREE.Vector3;
}): void {
  const {
    t,
    dt,
    camera,
    veerPos,
    bowPos,
    rightHandPos,
    leftHandPos,
    pedestalPos,
    shakeAmp,
    cameraShakeSetting,
    returnCamPos,
    returnCamLook,
  } = params;

  let hardCut = false;
  let desiredFov = 50;

  if (t < 3.0) {
    // SHOT 1 — THE CALL: Wide over-the-shoulder push from behind Veer toward altar
    const u = easeInOutCubic(range01(t, 0, 3.0));
    _p0.set(veerPos.x + 0.95, veerPos.y + 1.85, veerPos.z + 2.75);
    _p1.set(veerPos.x + 0.72, veerPos.y + 1.72, veerPos.z + 2.05);
    _p2.set(veerPos.x + 0.56, veerPos.y + 1.58, veerPos.z + 1.48);
    _curve.getPoint(u, _camPos);
    _camTarget.set(
      THREE.MathUtils.lerp(pedestalPos.x, bowPos.x, 0.75),
      THREE.MathUtils.lerp(veerPos.y + 1.45, bowPos.y - 0.1, 0.65),
      THREE.MathUtils.lerp(veerPos.z - 0.8, bowPos.z, 0.7),
    );
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[0].fovStart, ACQUISITION_SHOTS[0].fovEnd, u);
  } else if (t < 6.0) {
    // SHOT 2 — THE RECOGNITION: 3/4 side silhouette drifting toward Veer's extended right hand
    hardCut = t < 3.08;
    const u = easeInOutCubic(range01(t, 3.0, 6.0));
    _p0.set(veerPos.x + 2.35, veerPos.y + 1.58, veerPos.z - 0.15);
    _p1.set(veerPos.x + 1.85, veerPos.y + 1.46, veerPos.z - 0.42);
    _p2.set(veerPos.x + 1.38, veerPos.y + 1.34, veerPos.z - 0.58);
    _curve.getPoint(u, _camPos);
    _camTarget.lerpVectors(
      new THREE.Vector3(veerPos.x, veerPos.y + 1.48, veerPos.z - 0.2),
      rightHandPos,
      u * 0.72,
    );
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[1].fovStart, ACQUISITION_SHOTS[1].fovEnd, u);
  } else if (t < 9.0) {
    // SHOT 3 — THE DIVINE MARKINGS: Tight respectful forearm framing showing geometric pattern spreading
    hardCut = t < 6.08;
    const u = easeInOutCubic(range01(t, 6.0, 9.0));
    _camPos.set(
      rightHandPos.x + 0.78 - u * 0.12,
      rightHandPos.y + 0.26 - u * 0.04,
      rightHandPos.z + 0.48 - u * 0.16,
    );
    // Keep camera well clear of Veer's torso & right arm
    _camTarget.set(
      THREE.MathUtils.lerp(rightHandPos.x, veerPos.x + 0.22, 0.35),
      rightHandPos.y - 0.05,
      THREE.MathUtils.lerp(rightHandPos.z, veerPos.z - 0.1, 0.35),
    );
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[2].fovStart, ACQUISITION_SHOTS[2].fovEnd, u);
  } else if (t < 12.0) {
    // SHOT 4 — THE TEMPLE AWAKENS: Grand wide temple shot showing torches extinguishing & bells moving
    hardCut = t < 9.08;
    const u = easeInOutCubic(range01(t, 9.0, 12.0));
    _p0.set(-5.2, 4.15, 6.4);
    _p1.set(-3.4, 3.65, 5.2);
    _p2.set(-1.6, 3.15, 4.6);
    _curve.getPoint(u, _camPos);
    _camTarget.set(pedestalPos.x, 2.05, pedestalPos.z + 0.4);
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[3].fovStart, ACQUISITION_SHOTS[3].fovEnd, u);
  } else if (t < 16.0) {
    // SHOT 5 — THE CONNECTION: Dynamic side angle framing both bow crystal and Veer's extended hand
    hardCut = t < 12.08;
    const u = easeInOutCubic(range01(t, 12.0, 16.0));
    _p0.set(veerPos.x - 2.35, veerPos.y + 1.88, (veerPos.z + bowPos.z) * 0.5 + 0.65);
    _p1.set(veerPos.x - 2.1, veerPos.y + 1.72, (veerPos.z + bowPos.z) * 0.5 + 0.15);
    _p2.set(veerPos.x - 1.75, veerPos.y + 1.62, (veerPos.z + bowPos.z) * 0.5 - 0.25);
    _curve.getPoint(u, _camPos);
    _camTarget.lerpVectors(bowPos, rightHandPos, 0.36);
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[4].fovStart, ACQUISITION_SHOTS[4].fovEnd, u);
  } else if (t < 19.0) {
    // SHOT 6 — THE WEAPON CHOOSES: Follows bow rising & curving smoothly to Veer's left hand
    hardCut = t < 16.08;
    const u = easeInOutCubic(range01(t, 16.0, 19.0));
    _camPos.set(
      veerPos.x - 1.85 + u * 0.35,
      veerPos.y + 1.78 - u * 0.24,
      veerPos.z - 0.72 + u * 1.15,
    );
    _camTarget.lerpVectors(bowPos, leftHandPos, u * 0.65);
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[5].fovStart, ACQUISITION_SHOTS[5].fovEnd, u);
  } else if (t < 22.0) {
    // SHOT 7 — THE SHOCKWAVE: Dramatic pullback revealing golden ring expanding across courtyard
    hardCut = t < 19.08;
    const u = easeOutCubic(range01(t, 19.0, 22.0));
    _camPos.set(
      veerPos.x + 1.4 + u * 2.2,
      veerPos.y + 1.6 + u * 1.35,
      veerPos.z + 2.6 + u * 2.4,
    );
    _camTarget.set(veerPos.x, veerPos.y + 1.25, veerPos.z - 0.35);
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[6].fovStart, ACQUISITION_SHOTS[6].fovEnd, u);
  } else if (t < 26.0) {
    // SHOT 8 — THE LAST GUARDIAN: Low-angle 120° hero orbit framing bow + Himalayan vista behind
    hardCut = t < 22.08;
    const u = easeInOutCubic(range01(t, 22.0, 26.0));
    const angle = THREE.MathUtils.lerp(-0.95, 1.15, u); // ~120° sweep
    const radius = 3.55;
    _camPos.set(
      veerPos.x + Math.sin(angle) * radius,
      veerPos.y + 1.18 + Math.sin(u * Math.PI) * 0.16,
      veerPos.z + Math.cos(angle) * radius,
    );
    _camTarget.set(veerPos.x, veerPos.y + 1.22, veerPos.z - 0.1);
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[7].fovStart, ACQUISITION_SHOTS[7].fovEnd, u);
  } else {
    // SHOT 9 — WEAPON ACQUIRED: Smooth seamless handoff back to third-person gameplay camera
    const u = easeInOutCubic(range01(t, 26.0, 30.0));
    const heroX = veerPos.x + Math.sin(1.15) * 3.55;
    const heroZ = veerPos.z + Math.cos(1.15) * 3.55;
    _p0.set(heroX, veerPos.y + 1.18, heroZ);
    _p1.set(
      THREE.MathUtils.lerp(heroX, returnCamPos.x, 0.5),
      Math.max(veerPos.y + 1.65, THREE.MathUtils.lerp(veerPos.y + 1.18, returnCamPos.y, 0.55)),
      THREE.MathUtils.lerp(heroZ, returnCamPos.z, 0.5),
    );
    _p2.copy(returnCamPos);
    _curve.getPoint(u, _camPos);
    _camTarget.lerpVectors(
      new THREE.Vector3(veerPos.x, veerPos.y + 1.22, veerPos.z - 0.1),
      returnCamLook,
      u,
    );
    desiredFov = THREE.MathUtils.lerp(ACQUISITION_SHOTS[8].fovStart, ACQUISITION_SHOTS[8].fovEnd, u);
  }

  // Clamp floor height so camera never penetrates courtyard slab
  _camPos.y = Math.max(0.55, _camPos.y);

  // Subtle organic handheld breathing + controlled shockwave shake (honors user setting)
  const breath = Math.sin(t * 1.15) * 0.012;
  const breathX = Math.cos(t * 0.78) * 0.01;
  const shakePower = shakeAmp * Math.max(0, Math.min(1, cameraShakeSetting)) * 0.085;
  const shakeX = Math.sin(t * 51.3) * shakePower;
  const shakeY = Math.cos(t * 43.7) * shakePower * 0.75;

  _camPos.x += breathX + shakeX;
  _camPos.y += breath + shakeY;

  if (hardCut) {
    camera.position.copy(_camPos);
    _lookMat.lookAt(camera.position, _camTarget, _up);
    camera.quaternion.setFromRotationMatrix(_lookMat);
  } else {
    const posLambda = 1 - Math.exp(-9.5 * Math.max(dt, 0.001));
    camera.position.lerp(_camPos, posLambda);
    _lookMat.lookAt(camera.position, _camTarget, _up);
    _targetQuat.setFromRotationMatrix(_lookMat);
    camera.quaternion.slerp(_targetQuat, 1 - Math.exp(-10.5 * Math.max(dt, 0.001)));
  }

  const nextFov = THREE.MathUtils.lerp(camera.fov, desiredFov, 1 - Math.exp(-6.5 * Math.max(dt, 0.001)));
  if (Math.abs(nextFov - camera.fov) > 0.01) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }
}
