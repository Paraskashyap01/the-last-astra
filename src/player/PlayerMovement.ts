import * as THREE from 'three';

/**
 * Phase 2.1 movement tuning constants and camera-relative velocity math.
 * Speeds: Idle 0 | Slow 1.4 | Walk 2.2 | Jog 3.8 | Sprint 6.5 | Crouch 1.2 m/s
 */
export const MOVEMENT_CONFIG = {
  slowWalkSpeed: 1.4,
  walkSpeed: 2.2,
  jogSpeed: 3.8,
  sprintSpeed: 6.5,
  crouchSpeed: 1.2,

  // Momentum-aware acceleration & deceleration
  walkAccel: 14.0,
  runAccel: 22.0,
  groundDecel: 25.0,
  airAccel: 5.0,
  rotationSmoothness: 11.5,

  gravity: 9.81,
  fallGravityMultiplier: 1.42,
  terminalFallSpeed: 28.0,

  // ~1.1m jump apex: v0 = sqrt(2 * g * h)
  jumpHeight: 1.1,
  jumpVelocity: Math.sqrt(2 * 9.81 * 1.1),
  coyoteTimeSec: 0.1,
  jumpBufferSec: 0.12,

  // Directional dodge: 2.8m across 0.65s, 0.4s cooldown
  dodgeDistance: 2.8,
  dodgeDurationSec: 0.65,
  dodgeCooldownSec: 0.4,
  dodgeSpeed: 2.8 / 0.65,

  // Normalized Veer dimensions (raw GLB 1.8803m * 0.968 = 1.82m)
  veerGameplayScale: 0.968,
  characterHeight: 1.82,
  capsuleRadius: 0.34,
  standHalfHeight: 0.56,
  crouchHalfHeight: 0.25,
  stepHeight: 0.35,
  maxSlopeDeg: 45,
} as const;

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Compute normalized world-space XZ wish direction relative to camera yaw */
export function computeCameraRelativeWishDir(
  cameraYaw: number,
  inputX: number,
  inputZ: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  if (Math.abs(inputX) < 1e-4 && Math.abs(inputZ) < 1e-4) {
    return out.set(0, 0, 0);
  }
  _fwd.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
  _right.crossVectors(_fwd, _up).normalize();

  out.set(0, 0, 0);
  out.addScaledVector(_fwd, inputZ);
  out.addScaledVector(_right, inputX);
  const lenSq = out.lengthSq();
  if (lenSq > 1e-6) {
    out.multiplyScalar(1 / Math.sqrt(lenSq));
  }
  return out;
}

/** Shortest-angle interpolation for smooth yaw rotation */
export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
