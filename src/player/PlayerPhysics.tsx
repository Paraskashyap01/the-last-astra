import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useRapier } from '@react-three/rapier';
import { MOVEMENT_CONFIG } from './PlayerMovement';

/**
 * Headroom check before allowing standing up from crouch (e.g., beneath the low West Gallery lintel).
 * Casts upward from the crouched capsule crown to standing head height.
 */
export function hasHeadroomToStand(
  world: ReturnType<typeof useRapier>['world'],
  rapier: ReturnType<typeof useRapier>['rapier'],
  feetPos: THREE.Vector3,
  excludeCollider?: unknown,
): boolean {
  const originY = feetPos.y + 1.02;
  const neededClearance = MOVEMENT_CONFIG.characterHeight - 1.02 + 0.08;
  const offsets: Array<[number, number]> = [
    [0, 0],
    [0.18, 0],
    [-0.18, 0],
    [0, 0.18],
    [0, -0.18],
  ];

  for (const [ox, oz] of offsets) {
    const ray = new rapier.Ray(
      { x: feetPos.x + ox, y: originY, z: feetPos.z + oz },
      { x: 0, y: 1, z: 0 },
    );
    const hit = world.castRay(
      ray,
      neededClearance,
      true,
      undefined,
      undefined,
      excludeCollider as never,
    );
    if (hit && hit.timeOfImpact < neededClearance) {
      return false;
    }
  }
  return true;
}

/**
 * Lightweight ground probe below Veer to verify solid footing & keep slopes sticky.
 */
export function probeGroundDistance(
  world: ReturnType<typeof useRapier>['world'],
  rapier: ReturnType<typeof useRapier>['rapier'],
  feetPos: THREE.Vector3,
  excludeCollider?: unknown,
  maxDist = 0.65,
): number | null {
  const ray = new rapier.Ray(
    { x: feetPos.x, y: feetPos.y + 0.28, z: feetPos.z },
    { x: 0, y: -1, z: 0 },
  );
  const hit = world.castRay(
    ray,
    maxDist + 0.28,
    true,
    undefined,
    undefined,
    excludeCollider as never,
  );
  if (hit && Number.isFinite(hit.timeOfImpact)) {
    return hit.timeOfImpact - 0.28;
  }
  return null;
}

/**
 * Simple pooled dust/splash particle emitter hook for footstep & landing feedback.
 */
export interface StepBurst {
  x: number;
  y: number;
  z: number;
  isWet: boolean;
  scale: number;
}

export function useFootstepDustPool() {
  const queueRef = useRef<StepBurst[]>([]);

  useEffect(() => {
    queueRef.current = [];
  }, []);

  const emitBurst = (x: number, y: number, z: number, isWet: boolean, scale = 1) => {
    if (queueRef.current.length > 16) queueRef.current.shift();
    queueRef.current.push({ x, y, z, isWet, scale });
  };

  return { queueRef, emitBurst };
}
