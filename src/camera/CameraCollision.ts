import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { CAMERA_SETTINGS } from './CameraSettings';

const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _probeOrigin = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

/**
 * Multi-ray Rapier camera collision sweep preventing the third-person camera
 * from clipping behind stone walls, pillars, or low gallery ceilings.
 * Always ignores the player collider handle when provided.
 */
export function resolveCameraDistance(
  world: ReturnType<typeof useRapier>['world'],
  rapier: ReturnType<typeof useRapier>['rapier'],
  origin: THREE.Vector3,
  desiredPos: THREE.Vector3,
  desiredDist: number,
  excludeCollider?: unknown,
): number {
  _dir.subVectors(desiredPos, origin);
  const fullDist = _dir.length();
  if (fullDist < 1e-4) return desiredDist;
  _dir.multiplyScalar(1 / fullDist);

  // Small lateral fan simulates sphere-cast clearance against tight pillar corners
  _right.crossVectors(_dir, _worldUp);
  if (_right.lengthSq() > 1e-5) _right.normalize();
  else _right.set(1, 0, 0);

  const offsets = [0, 0.14, -0.14];
  let safeDist = desiredDist;

  for (const lat of offsets) {
    _probeOrigin.copy(origin).addScaledVector(_right, lat);
    const ray = new rapier.Ray(
      { x: _probeOrigin.x, y: _probeOrigin.y, z: _probeOrigin.z },
      { x: _dir.x, y: _dir.y, z: _dir.z },
    );

    const hit = world.castRay(
      ray,
      desiredDist + CAMERA_SETTINGS.collisionMargin,
      true,
      undefined,
      undefined,
      excludeCollider as never,
    );

    if (hit && Number.isFinite(hit.timeOfImpact)) {
      const clamped = Math.max(0.55, hit.timeOfImpact - CAMERA_SETTINGS.collisionMargin);
      if (clamped < safeDist) safeDist = clamped;
    }
  }

  return safeDist;
}
