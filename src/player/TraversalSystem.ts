import * as THREE from 'three';
import { useRapier } from '@react-three/rapier';
import { MOVEMENT_CONFIG } from './PlayerMovement';

export type TraversalKind = 'vault' | 'climb';

export interface TraversalPlan {
  kind: TraversalKind;
  startPos: THREE.Vector3;
  apexPos: THREE.Vector3;
  endPos: THREE.Vector3;
  faceYaw: number;
  duration: number;
  obstacleHeight: number;
}

export interface TraversalDebugState {
  active: boolean;
  kind: TraversalKind | null;
  waistOrigin: THREE.Vector3;
  waistHit: THREE.Vector3 | null;
  downOrigin: THREE.Vector3;
  downHit: THREE.Vector3 | null;
  destination: THREE.Vector3 | null;
}

const _fwd = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _hitPt = new THREE.Vector3();

/**
 * Contextual Traversal Detector & Arc Trajectory Solver:
 * - Low obstacles (0.35m – 1.10m): automatic Vault over the obstacle to verified landing space.
 * - Climbable ledges (1.10m – 2.20m): pull-up Ledge Climb onto verified flat upper surface.
 * - Safely rejects walls, pillars too narrow/steep, low ceilings, or blocked destinations.
 */
export class TraversalSystem {
  public plan: TraversalPlan | null = null;
  public elapsed = 0;

  public readonly debug: TraversalDebugState = {
    active: false,
    kind: null,
    waistOrigin: new THREE.Vector3(),
    waistHit: null,
    downOrigin: new THREE.Vector3(),
    downHit: null,
    destination: null,
  };

  public isActive(): boolean {
    return this.plan !== null;
  }

  public cancel(): void {
    this.plan = null;
    this.elapsed = 0;
    this.debug.active = false;
    this.debug.kind = null;
  }

  /**
   * Probes directly ahead of Veer when Space is pressed.
   * Returns a safe TraversalPlan if a valid vault or climb ledge exists, else null.
   */
  public detect(params: {
    world: ReturnType<typeof useRapier>['world'];
    rapier: ReturnType<typeof useRapier>['rapier'];
    playerPos: THREE.Vector3;
    moveYaw: number;
    excludeCollider?: unknown;
  }): TraversalPlan | null {
    const { world, rapier, playerPos, moveYaw, excludeCollider } = params;
    _fwd.set(Math.sin(moveYaw), 0, Math.cos(moveYaw)).normalize();

    // 1. Forward waist-height probe (~0.62m above feet)
    _origin.set(playerPos.x, playerPos.y + 0.62, playerPos.z);
    this.debug.waistOrigin.copy(_origin);
    const waistRay = new rapier.Ray(
      { x: _origin.x, y: _origin.y, z: _origin.z },
      { x: _fwd.x, y: 0, z: _fwd.z },
    );
    const maxWallDist = 1.25;
    const hit = world.castRayAndGetNormal(
      waistRay,
      maxWallDist,
      true,
      undefined,
      undefined,
      excludeCollider as never,
    );

    if (!hit || !Number.isFinite(hit.timeOfImpact) || hit.timeOfImpact < 0.25) {
      this.debug.waistHit = null;
      this.debug.downHit = null;
      this.debug.destination = null;
      return null;
    }

    // Reject steep non-vertical ramps or thin edge glitches
    if (Math.abs(hit.normal.y) > 0.35) {
      return null;
    }

    _hitPt.set(
      _origin.x + _fwd.x * hit.timeOfImpact,
      _origin.y,
      _origin.z + _fwd.z * hit.timeOfImpact,
    );
    this.debug.waistHit = _hitPt.clone();

    // Face cleanly into the wall normal
    const wallYaw = Math.atan2(-hit.normal.x, -hit.normal.z);

    // 2. Overhead block check at 2.45m (never climb into a wall taller than 2.2m!)
    const highOrigin = { x: playerPos.x, y: playerPos.y + 2.42, z: playerPos.z };
    const highRay = new rapier.Ray(highOrigin, { x: _fwd.x, y: 0, z: _fwd.z });
    const highHit = world.castRay(
      highRay,
      hit.timeOfImpact + 0.55,
      true,
      undefined,
      undefined,
      excludeCollider as never,
    );
    if (highHit) {
      return null;
    }

    // 3. Downward raycast just past the obstacle face to find exact top ledge height
    const probeDist = hit.timeOfImpact + 0.52;
    const topX = playerPos.x + _fwd.x * probeDist;
    const topZ = playerPos.z + _fwd.z * probeDist;
    const topStartY = playerPos.y + 2.65;
    this.debug.downOrigin.set(topX, topStartY, topZ);

    const downRay = new rapier.Ray({ x: topX, y: topStartY, z: topZ }, { x: 0, y: -1, z: 0 });
    const topHit = world.castRayAndGetNormal(
      downRay,
      2.65,
      true,
      undefined,
      undefined,
      excludeCollider as never,
    );

    if (!topHit || !Number.isFinite(topHit.timeOfImpact) || topHit.normal.y < 0.72) {
      this.debug.downHit = null;
      return null;
    }

    const surfaceY = topStartY - topHit.timeOfImpact;
    const obsHeight = surfaceY - playerPos.y;
    this.debug.downHit = new THREE.Vector3(topX, surfaceY, topZ);

    // Reject tiny steps (< 0.35m, autostep handles those!) or ledges higher than 2.2m
    if (obsHeight < 0.35 || obsHeight > 2.2) {
      return null;
    }

    // 4. Decide Vault (0.35..1.10m + open landing far side) vs Climb (1.10..2.20m)
    if (obsHeight <= 1.1) {
      // Probe beyond the obstacle for landing ground (vault over thin walls/fallen pillars)
      const farDist = hit.timeOfImpact + 1.48;
      const farX = playerPos.x + _fwd.x * farDist;
      const farZ = playerPos.z + _fwd.z * farDist;
      const farRay = new rapier.Ray({ x: farX, y: surfaceY + 1.2, z: farZ }, { x: 0, y: -1, z: 0 });
      const farHit = world.castRayAndGetNormal(
        farRay,
        2.6,
        true,
        undefined,
        undefined,
        excludeCollider as never,
      );

      if (farHit && Number.isFinite(farHit.timeOfImpact) && farHit.normal.y > 0.7) {
        const farY = surfaceY + 1.2 - farHit.timeOfImpact;
        // Check landing headroom clearance (standing height 1.8m)
        const headClearRay = new rapier.Ray(
          { x: farX, y: farY + 0.3, z: farZ },
          { x: 0, y: 1, z: 0 },
        );
        const headBlocked = world.castRay(
          headClearRay,
          MOVEMENT_CONFIG.characterHeight - 0.25,
          true,
          undefined,
          undefined,
          excludeCollider as never,
        );
        if (!headBlocked && Math.abs(farY - playerPos.y) < 0.85) {
          const dest = new THREE.Vector3(farX, farY, farZ);
          this.debug.destination = dest.clone();
          return {
            kind: 'vault',
            startPos: playerPos.clone(),
            apexPos: new THREE.Vector3(topX, surfaceY + 0.34, topZ),
            endPos: dest,
            faceYaw: wallYaw,
            duration: 0.62,
            obstacleHeight: obsHeight,
          };
        }
      }
      // Fallback: if no far drop exists, allow climbing onto wide low platform if headroom clear
      const standClear = world.castRay(
        new rapier.Ray({ x: topX, y: surfaceY + 0.25, z: topZ }, { x: 0, y: 1, z: 0 }),
        MOVEMENT_CONFIG.characterHeight - 0.2,
        true,
        undefined,
        undefined,
        excludeCollider as never,
      );
      if (standClear) return null;
      const dest = new THREE.Vector3(topX, surfaceY, topZ);
      this.debug.destination = dest.clone();
      return {
        kind: 'climb',
        startPos: playerPos.clone(),
        apexPos: new THREE.Vector3(
          playerPos.x + _fwd.x * Math.max(0.15, hit.timeOfImpact - 0.15),
          surfaceY + 0.12,
          playerPos.z + _fwd.z * Math.max(0.15, hit.timeOfImpact - 0.15),
        ),
        endPos: dest,
        faceYaw: wallYaw,
        duration: 0.72,
        obstacleHeight: obsHeight,
      };
    }

    // Climbable ledge (1.10m – 2.20m) — ensure ample standing room on top
    const ledgeClearRay = new rapier.Ray(
      { x: topX, y: surfaceY + 0.28, z: topZ },
      { x: 0, y: 1, z: 0 },
    );
    const ledgeBlocked = world.castRay(
      ledgeClearRay,
      MOVEMENT_CONFIG.characterHeight - 0.22,
      true,
      undefined,
      undefined,
      excludeCollider as never,
    );
    if (ledgeBlocked) return null;

    // Also verify there's solid ledge support slightly deeper so we don't climb tiny poles/pillars!
    const deepX = playerPos.x + _fwd.x * (probeDist + 0.35);
    const deepZ = playerPos.z + _fwd.z * (probeDist + 0.35);
    const deepHit = world.castRay(
      new rapier.Ray({ x: deepX, y: surfaceY + 0.4, z: deepZ }, { x: 0, y: -1, z: 0 }),
      0.85,
      true,
      undefined,
      undefined,
      excludeCollider as never,
    );
    if (!deepHit) return null;

    const dest = new THREE.Vector3(topX + _fwd.x * 0.2, surfaceY, topZ + _fwd.z * 0.2);
    this.debug.destination = dest.clone();
    return {
      kind: 'climb',
      startPos: playerPos.clone(),
      apexPos: new THREE.Vector3(
        playerPos.x + _fwd.x * Math.max(0.15, hit.timeOfImpact - 0.18),
        surfaceY + 0.08,
        playerPos.z + _fwd.z * Math.max(0.15, hit.timeOfImpact - 0.18),
      ),
      endPos: dest,
      faceYaw: wallYaw,
      duration: 0.92,
      obstacleHeight: obsHeight,
    };
  }

  public start(plan: TraversalPlan): void {
    this.plan = plan;
    this.elapsed = 0;
    this.debug.active = true;
    this.debug.kind = plan.kind;
  }

  /** Advances traversal along smooth quadratic Bezier arc. Returns true while active. */
  public step(dt: number, outPos: THREE.Vector3): boolean {
    if (!this.plan) return false;
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / Math.max(0.05, this.plan.duration));
    // Smooth S-curve timing
    const u = t * t * (3 - 2 * t);
    const inv = 1 - u;

    // Quadratic Bezier: B(u) = (1-u)^2 * start + 2(1-u)u * apex + u^2 * end
    outPos.set(
      inv * inv * this.plan.startPos.x + 2 * inv * u * this.plan.apexPos.x + u * u * this.plan.endPos.x,
      inv * inv * this.plan.startPos.y + 2 * inv * u * this.plan.apexPos.y + u * u * this.plan.endPos.y,
      inv * inv * this.plan.startPos.z + 2 * inv * u * this.plan.apexPos.z + u * u * this.plan.endPos.z,
    );

    if (t >= 1) {
      this.cancel();
      return false;
    }
    return true;
  }
}
