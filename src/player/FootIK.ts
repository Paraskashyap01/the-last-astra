import * as THREE from 'three';
import { useRapier } from '@react-three/rapier';
import { applyWorldQuatToBone, HumanoidRigMap } from './HumanoidRig';
import { MOVEMENT_CONFIG } from './PlayerMovement';

export interface FootIKDebugState {
  leftRayOrigin: THREE.Vector3;
  leftRayHit: THREE.Vector3 | null;
  leftTarget: THREE.Vector3;
  rightRayOrigin: THREE.Vector3;
  rightRayHit: THREE.Vector3 | null;
  rightTarget: THREE.Vector3;
  pelvisOffsetY: number;
  slopeDeg: number;
}

const _hipW = new THREE.Vector3();
const _kneeW = new THREE.Vector3();
const _footW = new THREE.Vector3();
const _targetW = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _curDir = new THREE.Vector3();
const _kneeGoal = new THREE.Vector3();
const _poleW = new THREE.Vector3();
const _fwdW = new THREE.Vector3();
const _normalL = new THREE.Vector3(0, 1, 0);
const _normalR = new THREE.Vector3(0, 1, 0);
const _upW = new THREE.Vector3(0, 1, 0);
const _qDelta = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();
const _qBoneW = new THREE.Quaternion();
const _qDesiredW = new THREE.Quaternion();

/**
 * Analytical Two-Bone Leg Inverse Kinematics + Foot Locking System.
 * - Zero heap allocations per frame.
 * - Runs strictly AFTER AnimationMixer.update(dt).
 * - Uses downward Rapier raycasts beneath actual foot world positions.
 * - Softly clamps max reach, drops pelvis slightly on uneven stairs/slopes,
 *   aligns ankle orientation to ground normal, and locks planted feet against drift.
 */
export class FootIKSolver {
  private rig: HumanoidRigMap;
  private pelvisOffsetY = 0;
  private leftFootOffset = 0;
  private rightFootOffset = 0;
  private leftLockPos = new THREE.Vector3();
  private rightLockPos = new THREE.Vector3();
  private leftLocked = false;
  private rightLocked = false;
  private smoothSlopeDeg = 0;

  public readonly debug: FootIKDebugState = {
    leftRayOrigin: new THREE.Vector3(),
    leftRayHit: new THREE.Vector3(),
    leftTarget: new THREE.Vector3(),
    rightRayOrigin: new THREE.Vector3(),
    rightRayHit: new THREE.Vector3(),
    rightTarget: new THREE.Vector3(),
    pelvisOffsetY: 0,
    slopeDeg: 0,
  };

  constructor(rig: HumanoidRigMap) {
    this.rig = rig;
  }

  public solve(params: {
    dt: number;
    world: ReturnType<typeof useRapier>['world'];
    rapier: ReturnType<typeof useRapier>['rapier'];
    excludeCollider?: unknown;
    playerPos: THREE.Vector3;
    playerYaw: number;
    weightL: number;
    weightR: number;
    globalWeight: number;
  }): void {
    const {
      dt,
      world,
      rapier,
      excludeCollider,
      playerPos,
      playerYaw,
      weightL,
      weightR,
      globalWeight,
    } = params;

    const { pelvis, thighL, calfL, footL, thighR, calfR, footR } = this.rig.bones;
    if (!pelvis || !thighL || !calfL || !footL || !thighR || !calfR || !footR) return;

    if (globalWeight <= 0.02) {
      this.leftLocked = false;
      this.rightLocked = false;
      this.pelvisOffsetY *= Math.exp(-10 * dt);
      return;
    }

    const scale = MOVEMENT_CONFIG.veerGameplayScale;
    const footSoleHeight = 0.095; // Ankle height above boot sole

    this.rig.root.updateMatrixWorld(true);
    _fwdW.set(Math.sin(playerYaw), 0, Math.cos(playerYaw));

    // Raycast beneath left and right ankles
    const rayFoot = (
      footBone: THREE.Object3D,
      outOrigin: THREE.Vector3,
      outHit: THREE.Vector3,
      outNormal: THREE.Vector3,
    ): { hitY: number; ok: boolean } => {
      footBone.getWorldPosition(_footW);
      outOrigin.set(_footW.x, Math.max(playerPos.y + 0.65, _footW.y + 0.45), _footW.z);
      const ray = new rapier.Ray(
        { x: outOrigin.x, y: outOrigin.y, z: outOrigin.z },
        { x: 0, y: -1, z: 0 },
      );
      const hit = world.castRayAndGetNormal(
        ray,
        1.4,
        true,
        undefined,
        undefined,
        excludeCollider as never,
      );
      if (hit && Number.isFinite(hit.timeOfImpact)) {
        const hy = outOrigin.y - hit.timeOfImpact;
        outHit.set(outOrigin.x, hy, outOrigin.z);
        outNormal.set(hit.normal.x, hit.normal.y, hit.normal.z).normalize();
        if (outNormal.y < 0.4) outNormal.set(0, 1, 0);
        return { hitY: hy, ok: true };
      }
      outHit.set(_footW.x, playerPos.y, _footW.z);
      outNormal.set(0, 1, 0);
      return { hitY: playerPos.y, ok: false };
    };

    const resL = rayFoot(footL.bone, this.debug.leftRayOrigin, this.debug.leftRayHit!, _normalL);
    const resR = rayFoot(footR.bone, this.debug.rightRayOrigin, this.debug.rightRayHit!, _normalR);

    // Estimate surface slope angle from contact normals
    const avgNy = THREE.MathUtils.clamp((_normalL.y + _normalR.y) * 0.5, 0, 1);
    const targetSlopeDeg = THREE.MathUtils.radToDeg(Math.acos(avgNy));
    this.smoothSlopeDeg += (targetSlopeDeg - this.smoothSlopeDeg) * (1 - Math.exp(-8 * dt));
    this.debug.slopeDeg = +this.smoothSlopeDeg.toFixed(1);

    // Clamp offsets safely within +/-0.28m so legs never pop or stretch awkwardly
    const rawOffL = THREE.MathUtils.clamp(resL.hitY - playerPos.y, -0.28, 0.28);
    const rawOffR = THREE.MathUtils.clamp(resR.hitY - playerPos.y, -0.28, 0.28);

    // Pelvis drops to lower foot on stairs/slopes so both feet can stay grounded
    const targetPelvisDrop = Math.min(0, Math.min(rawOffL, rawOffR)) * globalWeight;
    const rate = 1 - Math.exp(-12 * dt);
    this.pelvisOffsetY += (targetPelvisDrop - this.pelvisOffsetY) * rate;
    this.leftFootOffset += (rawOffL - this.leftFootOffset) * rate;
    this.rightFootOffset += (rawOffR - this.rightFootOffset) * rate;
    this.debug.pelvisOffsetY = +this.pelvisOffsetY.toFixed(3);

    // Apply subtle pelvis vertical offset in local space
    if (this.rig.zUpPelvis) {
      pelvis.bone.position.z += this.pelvisOffsetY / scale;
    } else {
      pelvis.bone.position.y += this.pelvisOffsetY / scale;
    }
    this.rig.root.updateMatrixWorld(true);

    // Foot planting / locking to eliminate residual sliding during stance phase
    const resolveLock = (
      footBone: THREE.Object3D,
      contactW: number,
      targetY: number,
      lockPos: THREE.Vector3,
      wasLocked: boolean,
      outTarget: THREE.Vector3,
    ): boolean => {
      footBone.getWorldPosition(_footW);
      if (contactW > 0.78 && globalWeight > 0.6) {
        if (!wasLocked) {
          lockPos.set(_footW.x, targetY, _footW.z);
        } else {
          // Release smoothly if drift exceeds 0.16m to prevent exaggerated stretching
          const drift = Math.hypot(lockPos.x - _footW.x, lockPos.z - _footW.z);
          if (drift > 0.16) {
            lockPos.lerp(_footW, 0.55);
          }
          lockPos.y = targetY;
        }
        outTarget.copy(lockPos);
        return true;
      }
      outTarget.set(_footW.x, targetY, _footW.z);
      return false;
    };

    this.leftLocked = resolveLock(
      footL.bone,
      weightL,
      playerPos.y + this.leftFootOffset + footSoleHeight,
      this.leftLockPos,
      this.leftLocked,
      this.debug.leftTarget,
    );
    this.rightLocked = resolveLock(
      footR.bone,
      weightR,
      playerPos.y + this.rightFootOffset + footSoleHeight,
      this.rightLockPos,
      this.rightLocked,
      this.debug.rightTarget,
    );

    const len1 = this.rig.thighLength * scale;
    const len2 = this.rig.calfLength * scale;

    this.solveTwoBoneLeg(
      thighL.bone,
      calfL.bone,
      footL.bone,
      this.debug.leftTarget,
      _normalL,
      len1,
      len2,
      weightL * globalWeight,
    );
    this.solveTwoBoneLeg(
      thighR.bone,
      calfR.bone,
      footR.bone,
      this.debug.rightTarget,
      _normalR,
      len1,
      len2,
      weightR * globalWeight,
    );
  }

  /**
   * Analytical Law-of-Cosines two-bone IK solver with stable forward knee pole target.
   */
  private solveTwoBoneLeg(
    thigh: THREE.Object3D,
    calf: THREE.Object3D,
    foot: THREE.Object3D,
    goalPos: THREE.Vector3,
    groundNormal: THREE.Vector3,
    l1: number,
    l2: number,
    weight: number,
  ): void {
    if (weight <= 0.02) return;

    thigh.getWorldPosition(_hipW);
    calf.getWorldPosition(_kneeW);
    foot.getWorldPosition(_footW);

    // Blend current foot toward target
    _targetW.copy(_footW).lerp(goalPos, Math.min(1, weight * 0.88));
    _toTarget.subVectors(_targetW, _hipW);

    const maxReach = (l1 + l2) * 0.985;
    const minReach = Math.abs(l1 - l2) + 0.05;
    const dist = THREE.MathUtils.clamp(_toTarget.length(), minReach, maxReach);
    _dir.copy(_toTarget).normalize();

    // Law of cosines for knee bend angle
    const cosAngle = THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
    const kneeOffLen = Math.sin(Math.acos(cosAngle)) * l1;
    const alongLen = cosAngle * l1;

    // Stable knee pole strictly forward along Veer's facing direction
    _poleW.copy(_fwdW).addScaledVector(_dir, -_fwdW.dot(_dir));
    if (_poleW.lengthSq() < 1e-4) _poleW.set(0, 0, 1);
    else _poleW.normalize();

    _kneeGoal
      .copy(_hipW)
      .addScaledVector(_dir, alongLen)
      .addScaledVector(_poleW, kneeOffLen);

    // Rotate thigh so hip->knee points toward _kneeGoal
    _curDir.subVectors(_kneeW, _hipW).normalize();
    _toTarget.subVectors(_kneeGoal, _hipW).normalize();
    _qDelta.setFromUnitVectors(_curDir, _toTarget);
    thigh.getWorldQuaternion(_qBoneW);
    _qDesiredW.copy(_qDelta).multiply(_qBoneW).normalize();
    applyWorldQuatToBone(thigh, _qDesiredW, _qParent);
    thigh.updateMatrixWorld(true);

    // Recompute knee & foot positions, then rotate calf toward final target
    calf.getWorldPosition(_kneeW);
    foot.getWorldPosition(_footW);
    _curDir.subVectors(_footW, _kneeW).normalize();
    _toTarget.subVectors(_targetW, _kneeW).normalize();
    _qDelta.setFromUnitVectors(_curDir, _toTarget);
    calf.getWorldQuaternion(_qBoneW);
    _qDesiredW.copy(_qDelta).multiply(_qBoneW).normalize();
    applyWorldQuatToBone(calf, _qDesiredW, _qParent);
    calf.updateMatrixWorld(true);

    // Gentle ankle alignment to ground surface normal (keeps boots flat on stairs & slopes)
    _qDelta.setFromUnitVectors(_upW, groundNormal);
    foot.getWorldQuaternion(_qBoneW);
    _qDesiredW.copy(_qDelta).multiply(_qBoneW).normalize();
    _qBoneW.slerp(_qDesiredW, Math.min(0.65, weight * 0.65));
    applyWorldQuatToBone(foot, _qBoneW, _qParent);
  }
}
