import * as THREE from 'three';
import {
  buildLocalQuatFromWorldDelta,
  HumanoidBoneRole,
  HumanoidRigMap,
} from './HumanoidRig';

export type PlayerAnimName =
  // Living Idle
  | 'Idle'
  | 'IdleLookAround'
  | 'IdleAdjustArmour'
  | 'IdleLookBow'
  | 'IdleShiftWeight'
  // Locomotion
  | 'WalkSlow'
  | 'Walk'
  | 'WalkBackward'
  | 'Jog'
  | 'Sprint'
  | 'StartWalk'
  | 'StartRun'
  | 'StopWalk'
  | 'StopRun'
  // Turn in place
  | 'TurnLeft90'
  | 'TurnRight90'
  | 'Turn180'
  // Jump & Landing
  | 'JumpStart'
  | 'JumpRise'
  | 'JumpFall'
  | 'LandSoft'
  | 'LandHeavy'
  // Directional Dodge
  | 'DodgeForward'
  | 'DodgeBackward'
  | 'DodgeLeft'
  | 'DodgeRight'
  // Crouch
  | 'CrouchIdle'
  | 'CrouchWalk'
  // Traversal & Interaction
  | 'Vault'
  | 'ClimbLedge'
  | 'Interact';

export const LOCOMOTION_LOOP_CLIPS = new Set<PlayerAnimName>([
  'WalkSlow',
  'Walk',
  'WalkBackward',
  'Jog',
  'Sprint',
  'CrouchWalk',
]);

export const LOOPING_CLIPS = new Set<PlayerAnimName>([
  'Idle',
  'WalkSlow',
  'Walk',
  'WalkBackward',
  'Jog',
  'Sprint',
  'CrouchIdle',
  'CrouchWalk',
  'JumpRise',
  'JumpFall',
]);

const TRACKED_ROLES: HumanoidBoneRole[] = [
  'pelvis',
  'spine1',
  'spine2',
  'spine3',
  'neck',
  'head',
  'clavicleL',
  'upperArmL',
  'lowerArmL',
  'handL',
  'clavicleR',
  'upperArmR',
  'lowerArmR',
  'handR',
  'thighL',
  'calfL',
  'footL',
  'toeL',
  'thighR',
  'calfR',
  'footR',
  'toeR',
];

/**
 * Generates the complete Phase 2.1 skeletal animation library (31 clips total):
 * - Imports & preserves the GLB's native `Idle` clip untouched.
 * - Synthesizes 30 anatomically grounded skeletal clips directly on Veer's real bone hierarchy
 *   with biomechanical 8-phase gait, counter-rotating shoulders/pelvis, stabilized head,
 *   relaxed hands, directional dodges, turn-in-place, vault, and ledge climb.
 */
export function buildVeerAnimationClips(
  rig: HumanoidRigMap,
  existingClips: THREE.AnimationClip[],
): Map<PlayerAnimName, THREE.AnimationClip> {
  const clips = new Map<PlayerAnimName, THREE.AnimationClip>();
  const qTmp = new THREE.Quaternion();
  const vecTmp = new THREE.Vector3();

  const nativeIdle =
    THREE.AnimationClip.findByName(existingClips, 'Idle') ?? existingClips[0] ?? null;

  const setRot = (role: HumanoidBoneRole, rx: number, ry: number, rz: number, out: THREE.Quaternion): boolean => {
    const entry = rig.bones[role];
    if (!entry) return false;
    buildLocalQuatFromWorldDelta(entry, rx, ry, rz, out);
    return true;
  };

  const biasL = rig.biasThighL;
  const biasR = rig.biasThighR;

  const sampleClip = (
    name: PlayerAnimName,
    duration: number,
    steps: number,
    poseFn: (phase: number, role: HumanoidBoneRole, out: THREE.Quaternion) => boolean,
    pelvisOffsetFn?: (phase: number, out: THREE.Vector3, rest: THREE.Vector3) => void,
  ): THREE.AnimationClip => {
    const times: number[] = [];
    for (let i = 0; i <= steps; i++) times.push((i / steps) * duration);

    const tracks: THREE.KeyframeTrack[] = [];
    for (const role of TRACKED_ROLES) {
      const entry = rig.bones[role];
      if (!entry) continue;
      const vals: number[] = [];
      let used = false;
      for (let i = 0; i <= steps; i++) {
        const p = i / steps;
        const wrote = poseFn(p, role, qTmp);
        if (wrote) used = true;
        else qTmp.copy(entry.qLRest);
        vals.push(qTmp.x, qTmp.y, qTmp.z, qTmp.w);
      }
      if (used) {
        tracks.push(new THREE.QuaternionKeyframeTrack(`${entry.name}.quaternion`, times, vals));
      }
    }

    const pelvis = rig.bones.pelvis;
    if (pelvis && pelvisOffsetFn) {
      const pVals: number[] = [];
      for (let i = 0; i <= steps; i++) {
        pelvisOffsetFn(i / steps, vecTmp, pelvis.pLRest);
        pVals.push(vecTmp.x, vecTmp.y, vecTmp.z);
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${pelvis.name}.position`, times, pVals));
    }

    return new THREE.AnimationClip(name, duration, tracks);
  };

  /**
   * 8-phase biomechanical gait generator:
   * - Heel contact (0.0), weight acceptance (0.12), midstance (0.25), heel lift (0.38),
   *   toe push-off (0.50), initial swing (0.62), mid-swing (0.75), terminal swing (0.88).
   */
  const buildGait = (
    name: PlayerAnimName,
    duration: number,
    stride: number,
    kneeSwing: number,
    kneeStance: number,
    armSwing: number,
    elbowBase: number,
    leanFwd: number,
    torsoTwist: number,
    bobAmp: number,
    hipDrop: number,
    pelvisSway: number,
    dirSign = 1,
  ): THREE.AnimationClip =>
    sampleClip(
      name,
      duration,
      24,
      (p, role, out) => {
        const a = p * Math.PI * 2 * dirSign;
        const s = Math.sin(a);
        const c = Math.cos(a);

        // Asymmetric stance vs swing thigh wave gives authentic heel-strike & push-off feel
        const hipL = (s + 0.14 * Math.sin(a * 2 + 0.4)) * stride;
        const hipR = (-s + 0.14 * Math.sin(a * 2 + 0.4 + Math.PI)) * stride;

        // Knee bends sharply during swing recovery and softly absorbs weight on landing
        const swingL = Math.max(0, Math.sin(a + 0.55));
        const swingR = Math.max(0, Math.sin(a + Math.PI + 0.55));
        const acceptL = Math.max(0, Math.cos(a * 2 - 0.3)) * Math.max(0, c);
        const acceptR = Math.max(0, Math.cos(a * 2 - 0.3)) * Math.max(0, -c);

        const kL = 0.05 + swingL * kneeSwing + acceptL * kneeStance;
        const kR = 0.05 + swingR * kneeSwing + acceptR * kneeStance;

        // Ankle: heel strike dorsiflex (-), push-off plantarflex (+)
        const ankleL = Math.max(-0.32, Math.min(0.42, -c * 0.24 + Math.max(0, -s) * 0.26 - kL * 0.12));
        const ankleR = Math.max(-0.32, Math.min(0.42, c * 0.24 + Math.max(0, s) * 0.26 - kR * 0.12));

        // Toe bend at push-off
        const toeL = Math.max(0, -s) * 0.38;
        const toeR = Math.max(0, s) * 0.38;

        // Secondary slight upper-body bob
        const bounce = Math.cos(a * 2) * 0.02;

        switch (role) {
          case 'pelvis':
            return setRot(role, leanFwd * 0.25 + bounce, -s * torsoTwist * 0.55, s * pelvisSway, out);
          case 'spine1':
            return setRot(role, leanFwd * 0.45 + bounce * 0.6, s * torsoTwist * 0.6, -s * pelvisSway * 0.5, out);
          case 'spine2':
            return setRot(role, leanFwd * 0.3, s * torsoTwist * 0.55, 0, out);
          case 'spine3':
            return setRot(role, leanFwd * 0.15, s * torsoTwist * 0.32, 0, out);
          case 'neck':
            return setRot(role, -leanFwd * 0.65, -s * torsoTwist * 0.55, 0, out);
          case 'head':
            // Controlled head stabilization facing forward
            return setRot(role, -leanFwd * 0.35 - bounce, -s * torsoTwist * 0.35, -s * pelvisSway * 0.25, out);
          case 'thighL':
            return setRot(role, biasL - hipL - hipDrop * 0.28, 0, 0.025, out);
          case 'thighR':
            return setRot(role, biasR - hipR - hipDrop * 0.28, 0, -0.025, out);
          case 'calfL':
            return setRot(role, kL + hipDrop * 0.48, 0, 0, out);
          case 'calfR':
            return setRot(role, kR + hipDrop * 0.48, 0, 0, out);
          case 'footL':
            return setRot(role, ankleL, 0, 0, out);
          case 'footR':
            return setRot(role, ankleR, 0, 0, out);
          case 'toeL':
            return setRot(role, -toeL, 0, 0, out);
          case 'toeR':
            return setRot(role, -toeR, 0, 0, out);
          case 'clavicleL':
            return setRot(role, 0, s * torsoTwist * 0.22, -0.03 * Math.abs(s), out);
          case 'clavicleR':
            return setRot(role, 0, s * torsoTwist * 0.22, 0.03 * Math.abs(s), out);
          case 'upperArmL':
            return setRot(role, hipL * armSwing - 0.04, 0, -0.06, out);
          case 'upperArmR':
            return setRot(role, hipR * armSwing - 0.04, 0, 0.06, out);
          case 'lowerArmL':
            return setRot(role, -elbowBase - Math.max(0, -s) * 0.22, 0, 0, out);
          case 'lowerArmR':
            return setRot(role, -elbowBase - Math.max(0, s) * 0.22, 0, 0, out);
          case 'handL':
            return setRot(role, -0.08, 0, -0.05, out);
          case 'handR':
            return setRot(role, -0.08, 0, 0.05, out);
          default:
            return false;
        }
      },
      (p, out, rest) => {
        const a = p * Math.PI * 2;
        const bob = (Math.cos(a * 2) * 0.5 + 0.5) * bobAmp - bobAmp * 0.45;
        const swayX = Math.sin(a) * pelvisSway * 0.06;
        if (rig.zUpPelvis) out.set(rest.x + swayX, rest.y, rest.z - hipDrop * 0.3 + bob);
        else out.set(rest.x + swayX, rest.y - hipDrop * 0.3 + bob, rest.z);
      },
    );

  // =========================================================================
  // 1. IDLE & LIVING SECONDARY IDLES
  // =========================================================================
  if (nativeIdle) {
    clips.set('Idle', nativeIdle);
  } else {
    clips.set(
      'Idle',
      sampleClip('Idle', 3.4, 16, (p, role, out) => {
        const b = Math.sin(p * Math.PI * 2);
        if (role === 'spine1') return setRot(role, b * 0.018, 0, 0, out);
        if (role === 'spine2') return setRot(role, b * 0.015, 0, 0, out);
        return false;
      }),
    );
  }

  clips.set(
    'IdleLookAround',
    sampleClip('IdleLookAround', 3.8, 24, (p, role, out) => {
      const env = Math.sin(p * Math.PI);
      const scan = Math.sin(p * Math.PI * 2) * env;
      switch (role) {
        case 'spine2':
          return setRot(role, 0.02 * env, scan * 0.14, 0, out);
        case 'neck':
          return setRot(role, -0.06 * env, scan * 0.24, 0, out);
        case 'head':
          return setRot(role, -0.05 * env, scan * 0.28, scan * 0.04, out);
        default:
          return false;
      }
    }),
  );

  clips.set(
    'IdleAdjustArmour',
    sampleClip('IdleAdjustArmour', 3.2, 24, (p, role, out) => {
      const k = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
      const rub = Math.sin(p * Math.PI * 4) * k * 0.12;
      switch (role) {
        case 'spine2':
          return setRot(role, 0.04 * k, -0.14 * k, 0, out);
        case 'upperArmR':
          return setRot(role, -0.95 * k + rub, 0.42 * k, 0.28 * k, out);
        case 'lowerArmR':
          return setRot(role, -1.25 * k + rub, -0.25 * k, 0, out);
        case 'upperArmL':
          return setRot(role, -0.35 * k, 0, -0.12 * k, out);
        case 'lowerArmL':
          return setRot(role, -0.58 * k, 0, 0, out);
        case 'head':
          return setRot(role, 0.22 * k, 0.26 * k, 0, out);
        default:
          return false;
      }
    }),
  );

  clips.set(
    'IdleLookBow',
    sampleClip('IdleLookBow', 3.4, 20, (p, role, out) => {
      const k = Math.sin(p * Math.PI);
      switch (role) {
        case 'spine1':
          return setRot(role, -0.04 * k, 0.08 * k, 0, out);
        case 'neck':
          return setRot(role, -0.18 * k, 0.12 * k, 0, out);
        case 'head':
          return setRot(role, -0.18 * k, 0.15 * k, 0.03 * k, out);
        default:
          return false;
      }
    }),
  );

  clips.set(
    'IdleShiftWeight',
    sampleClip(
      'IdleShiftWeight',
      3.2,
      20,
      (p, role, out) => {
        const s = Math.sin(p * Math.PI * 2) * 0.85;
        switch (role) {
          case 'pelvis':
            return setRot(role, 0, s * 0.06, -s * 0.065, out);
          case 'spine1':
            return setRot(role, 0.02, -s * 0.04, s * 0.06, out);
          case 'thighL':
            return setRot(role, biasL - Math.max(0, s) * 0.08, 0, s * 0.05, out);
          case 'thighR':
            return setRot(role, biasR - Math.max(0, -s) * 0.08, 0, s * 0.05, out);
          case 'calfL':
            return setRot(role, Math.max(0, s) * 0.14, 0, 0, out);
          case 'calfR':
            return setRot(role, Math.max(0, -s) * 0.14, 0, 0, out);
          default:
            return false;
        }
      },
      (p, out, rest) => {
        const shiftX = Math.sin(p * Math.PI * 2) * 0.045;
        out.set(rest.x + shiftX, rest.y, rest.z);
      },
    ),
  );

  // =========================================================================
  // 2. LOCOMOTION (8-Phase Biomechanics)
  // =========================================================================
  clips.set('WalkSlow', buildGait('WalkSlow', 1.32, 0.3, 0.34, 0.12, 0.56, 0.14, 0.03, 0.06, 0.02, 0.015, 0.02));
  clips.set('Walk', buildGait('Walk', 1.02, 0.44, 0.5, 0.18, 0.78, 0.22, 0.06, 0.09, 0.032, 0.025, 0.028));
  clips.set('WalkBackward', buildGait('WalkBackward', 1.12, 0.34, 0.42, 0.14, 0.5, 0.24, -0.05, 0.07, 0.024, 0.03, 0.022, -1));
  clips.set('Jog', buildGait('Jog', 0.76, 0.64, 0.82, 0.24, 0.96, 0.68, 0.15, 0.12, 0.056, 0.045, 0.034));
  clips.set('Sprint', buildGait('Sprint', 0.56, 0.9, 1.12, 0.28, 1.16, 1.04, 0.31, 0.18, 0.08, 0.075, 0.042));

  // Starts & Stops (momentum absorption)
  clips.set(
    'StartWalk',
    sampleClip('StartWalk', 0.42, 12, (p, role, out) => {
      const k = Math.sin(p * Math.PI * 0.5);
      switch (role) {
        case 'spine1': return setRot(role, 0.1 * k, 0.05 * k, 0, out);
        case 'thighL': return setRot(role, biasL - 0.38 * k, 0, 0, out);
        case 'calfL': return setRot(role, 0.42 * k, 0, 0, out);
        case 'upperArmR': return setRot(role, -0.28 * k, 0, 0.06, out);
        default: return false;
      }
    }),
  );

  clips.set(
    'StartRun',
    sampleClip(
      'StartRun',
      0.46,
      14,
      (p, role, out) => {
        const k = Math.sin(p * Math.PI * 0.5);
        switch (role) {
          case 'spine1': return setRot(role, 0.28 * k, 0.08 * k, 0, out);
          case 'spine2': return setRot(role, 0.16 * k, 0, 0, out);
          case 'thighL': return setRot(role, biasL - 0.72 * k, 0, 0, out);
          case 'calfL': return setRot(role, 0.78 * k, 0, 0, out);
          case 'thighR': return setRot(role, biasR + 0.32 * k, 0, 0, out);
          case 'upperArmR': return setRot(role, -0.68 * k, 0, 0.08, out);
          case 'lowerArmR': return setRot(role, -0.92 * k, 0, 0, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        const dip = Math.sin(p * Math.PI) * 0.08;
        out.set(rest.x, rest.y, rest.z - dip);
      },
    ),
  );

  clips.set(
    'StopWalk',
    sampleClip('StopWalk', 0.42, 12, (p, role, out) => {
      const k = Math.sin(p * Math.PI);
      switch (role) {
        case 'spine1': return setRot(role, 0.08 * k, 0, 0, out);
        case 'thighL': return setRot(role, biasL - 0.22 * k, 0, 0, out);
        case 'calfL': return setRot(role, 0.28 * k, 0, 0, out);
        default: return false;
      }
    }),
  );

  clips.set(
    'StopRun',
    sampleClip(
      'StopRun',
      0.56,
      16,
      (p, role, out) => {
        const k = Math.sin(p * Math.PI);
        switch (role) {
          case 'pelvis': return setRot(role, -0.1 * k, 0.14 * k, 0, out);
          case 'spine1': return setRot(role, 0.16 * k, -0.12 * k, 0, out);
          case 'thighL': return setRot(role, biasL - 0.52 * k, 0, 0.05, out);
          case 'thighR': return setRot(role, biasR + 0.18 * k, 0, -0.05, out);
          case 'calfL': return setRot(role, 0.72 * k, 0, 0, out);
          case 'calfR': return setRot(role, 0.42 * k, 0, 0, out);
          case 'upperArmL': return setRot(role, 0.28 * k, 0, -0.18 * k, out);
          case 'upperArmR': return setRot(role, -0.32 * k, 0, 0.18 * k, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        const drop = Math.sin(p * Math.PI) * 0.12;
        out.set(rest.x, rest.y, rest.z - drop);
      },
    ),
  );

  // =========================================================================
  // 3. TURN IN PLACE (head/shoulders lead hips, stepping feet)
  // =========================================================================
  const buildTurn = (name: PlayerAnimName, duration: number, sign: number, amp: number) =>
    sampleClip(
      name,
      duration,
      16,
      (p, role, out) => {
        const env = Math.sin(p * Math.PI);
        const lead = Math.sin(Math.min(1, p * 1.45) * Math.PI) * sign * amp;
        const step = Math.sin(p * Math.PI * 2);
        switch (role) {
          case 'head': return setRot(role, 0, lead * 0.5, 0, out);
          case 'spine2': return setRot(role, 0.03 * env, lead * 0.35, 0, out);
          case 'pelvis': return setRot(role, 0, lead * 0.18, 0, out);
          case 'thighL': return setRot(role, biasL - Math.max(0, step) * 0.28 * env, 0, 0, out);
          case 'calfL': return setRot(role, Math.max(0, step) * 0.46 * env, 0, 0, out);
          case 'thighR': return setRot(role, biasR - Math.max(0, -step) * 0.28 * env, 0, 0, out);
          case 'calfR': return setRot(role, Math.max(0, -step) * 0.46 * env, 0, 0, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        out.set(rest.x, rest.y, rest.z - Math.sin(p * Math.PI) * 0.04);
      },
    );

  clips.set('TurnLeft90', buildTurn('TurnLeft90', 0.55, 1, 0.55));
  clips.set('TurnRight90', buildTurn('TurnRight90', 0.55, -1, 0.55));
  clips.set('Turn180', buildTurn('Turn180', 0.72, 1, 0.85));

  // =========================================================================
  // 4. JUMPING & LANDING
  // =========================================================================
  clips.set(
    'JumpStart',
    sampleClip(
      'JumpStart',
      0.24,
      8,
      (p, role, out) => {
        const k = Math.sin(p * Math.PI * 0.5);
        switch (role) {
          case 'spine1': return setRot(role, 0.18 - k * 0.26, 0, 0, out);
          case 'thighL': return setRot(role, biasL - 0.58 * k, 0, 0.03, out);
          case 'thighR': return setRot(role, biasR - 0.24 * k, 0, -0.03, out);
          case 'calfL': return setRot(role, 0.76 * k, 0, 0, out);
          case 'calfR': return setRot(role, 0.36 * k, 0, 0, out);
          case 'upperArmL': return setRot(role, -0.7 * k, 0, -0.14, out);
          case 'upperArmR': return setRot(role, -0.7 * k, 0, 0.14, out);
          case 'lowerArmL': return setRot(role, -0.48, 0, 0, out);
          case 'lowerArmR': return setRot(role, -0.48, 0, 0, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        const dip = Math.sin(p * Math.PI) * -0.07 + p * 0.08;
        out.set(rest.x, rest.y, rest.z + dip);
      },
    ),
  );

  clips.set(
    'JumpRise',
    sampleClip('JumpRise', 0.6, 10, (p, role, out) => {
      const s = Math.sin(p * Math.PI * 2) * 0.04;
      switch (role) {
        case 'spine1': return setRot(role, -0.08 + s, 0, 0, out);
        case 'thighL': return setRot(role, biasL - 0.62 + s, 0, 0.05, out);
        case 'thighR': return setRot(role, biasR - 0.18 - s, 0, -0.05, out);
        case 'calfL': return setRot(role, 0.92, 0, 0, out);
        case 'calfR': return setRot(role, 0.42, 0, 0, out);
        case 'footL': return setRot(role, 0.34, 0, 0, out);
        case 'footR': return setRot(role, 0.38, 0, 0, out);
        case 'upperArmL': return setRot(role, -0.45 + s, 0, -0.26, out);
        case 'upperArmR': return setRot(role, -0.32 - s, 0, 0.26, out);
        case 'lowerArmL': return setRot(role, -0.58, 0, 0, out);
        case 'lowerArmR': return setRot(role, -0.58, 0, 0, out);
        default: return false;
      }
    }),
  );

  clips.set(
    'JumpFall',
    sampleClip('JumpFall', 0.7, 10, (p, role, out) => {
      const s = Math.sin(p * Math.PI * 2) * 0.05;
      switch (role) {
        case 'spine1': return setRot(role, 0.18 + s, 0, 0, out);
        case 'thighL': return setRot(role, biasL - 0.38 + s, 0, 0.06, out);
        case 'thighR': return setRot(role, biasR - 0.28 - s, 0, -0.06, out);
        case 'calfL': return setRot(role, 0.56, 0, 0, out);
        case 'calfR': return setRot(role, 0.44, 0, 0, out);
        case 'footL': return setRot(role, -0.18, 0, 0, out);
        case 'footR': return setRot(role, -0.18, 0, 0, out);
        case 'upperArmL': return setRot(role, -0.22 + s, 0, -0.48, out);
        case 'upperArmR': return setRot(role, -0.22 - s, 0, 0.48, out);
        case 'lowerArmL': return setRot(role, -0.42, 0, 0, out);
        case 'lowerArmR': return setRot(role, -0.42, 0, 0, out);
        default: return false;
      }
    }),
  );

  const buildLand = (name: PlayerAnimName, duration: number, depth: number, bend: number) =>
    sampleClip(
      name,
      duration,
      12,
      (p, role, out) => {
        const k = Math.sin(p * Math.PI);
        switch (role) {
          case 'spine1': return setRot(role, k * bend * 0.52, 0, 0, out);
          case 'spine2': return setRot(role, k * bend * 0.28, 0, 0, out);
          case 'thighL': return setRot(role, biasL - k * bend, 0, 0.05, out);
          case 'thighR': return setRot(role, biasR - k * bend, 0, -0.05, out);
          case 'calfL': return setRot(role, k * bend * 1.42, 0, 0, out);
          case 'calfR': return setRot(role, k * bend * 1.42, 0, 0, out);
          case 'upperArmL': return setRot(role, -k * bend * 0.55, 0, -0.22 * k, out);
          case 'upperArmR': return setRot(role, -k * bend * 0.55, 0, 0.22 * k, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        out.set(rest.x, rest.y, rest.z - Math.sin(p * Math.PI) * depth);
      },
    );

  clips.set('LandSoft', buildLand('LandSoft', 0.28, 0.14, 0.44));
  clips.set('LandHeavy', buildLand('LandHeavy', 0.46, 0.34, 0.88));

  // =========================================================================
  // 5. DIRECTIONAL DODGES (Forward / Backward / Left / Right)
  // =========================================================================
  clips.set(
    'DodgeForward',
    sampleClip(
      'DodgeForward',
      0.65,
      24,
      (p, role, out) => {
        const tuck = Math.sin(p * Math.PI);
        const ease = p * p * (3 - 2 * p);
        switch (role) {
          case 'pelvis': return setRot(role, ease * Math.PI * 2, 0.1 * tuck, 0, out);
          case 'spine1': return setRot(role, 0.5 * tuck, 0, 0, out);
          case 'spine2': return setRot(role, 0.4 * tuck, 0, 0, out);
          case 'thighL': return setRot(role, biasL - 1.18 * tuck, 0, 0.08 * tuck, out);
          case 'thighR': return setRot(role, biasR - 1.08 * tuck, 0, -0.08 * tuck, out);
          case 'calfL': return setRot(role, 1.56 * tuck, 0, 0, out);
          case 'calfR': return setRot(role, 1.48 * tuck, 0, 0, out);
          case 'upperArmL': return setRot(role, -0.82 * tuck, 0, -0.15, out);
          case 'upperArmR': return setRot(role, -0.82 * tuck, 0, 0.15, out);
          case 'lowerArmL': return setRot(role, -1.25 * tuck, 0, 0, out);
          case 'lowerArmR': return setRot(role, -1.25 * tuck, 0, 0, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        out.set(rest.x, rest.y, rest.z - Math.sin(p * Math.PI) * 0.34);
      },
    ),
  );

  clips.set(
    'DodgeBackward',
    sampleClip(
      'DodgeBackward',
      0.58,
      20,
      (p, role, out) => {
        const k = Math.sin(p * Math.PI);
        switch (role) {
          case 'pelvis': return setRot(role, -0.28 * k, 0, 0, out);
          case 'spine1': return setRot(role, 0.32 * k, 0, 0, out);
          case 'thighL': return setRot(role, biasL - 0.58 * k, 0, 0.06, out);
          case 'thighR': return setRot(role, biasR + 0.32 * k, 0, -0.06, out);
          case 'calfL': return setRot(role, 0.72 * k, 0, 0, out);
          case 'calfR': return setRot(role, 0.54 * k, 0, 0, out);
          case 'upperArmL': return setRot(role, -0.62 * k, 0, -0.22 * k, out);
          case 'upperArmR': return setRot(role, -0.62 * k, 0, 0.22 * k, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        out.set(rest.x, rest.y, rest.z - Math.sin(p * Math.PI) * 0.16);
      },
    ),
  );

  const buildSideDodge = (name: PlayerAnimName, sign: number) =>
    sampleClip(
      name,
      0.58,
      20,
      (p, role, out) => {
        const k = Math.sin(p * Math.PI);
        switch (role) {
          case 'pelvis': return setRot(role, 0.12 * k, 0, -sign * 0.42 * k, out);
          case 'spine1': return setRot(role, 0.24 * k, sign * 0.18 * k, sign * 0.24 * k, out);
          case 'thighL': return setRot(role, biasL - 0.52 * k, 0, sign * 0.28 * k, out);
          case 'thighR': return setRot(role, biasR - 0.52 * k, 0, -sign * 0.28 * k, out);
          case 'calfL': return setRot(role, 0.85 * k, 0, 0, out);
          case 'calfR': return setRot(role, 0.85 * k, 0, 0, out);
          case 'upperArmL': return setRot(role, -0.45 * k, 0, -0.32 * k, out);
          case 'upperArmR': return setRot(role, -0.45 * k, 0, 0.32 * k, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        out.set(rest.x, rest.y, rest.z - Math.sin(p * Math.PI) * 0.2);
      },
    );

  clips.set('DodgeLeft', buildSideDodge('DodgeLeft', 1));
  clips.set('DodgeRight', buildSideDodge('DodgeRight', -1));

  // =========================================================================
  // 6. CROUCH
  // =========================================================================
  clips.set(
    'CrouchIdle',
    sampleClip(
      'CrouchIdle',
      2.4,
      14,
      (p, role, out) => {
        const br = Math.sin(p * Math.PI * 2) * 0.022;
        switch (role) {
          case 'pelvis': return setRot(role, 0.24, 0, 0, out);
          case 'spine1': return setRot(role, 0.22 + br, 0, 0, out);
          case 'spine2': return setRot(role, 0.14 + br, 0, 0, out);
          case 'neck': return setRot(role, -0.34, 0, 0, out);
          case 'thighL': return setRot(role, biasL - 0.78, 0, 0.06, out);
          case 'thighR': return setRot(role, biasR - 0.62, 0, -0.06, out);
          case 'calfL': return setRot(role, 1.18, 0, 0, out);
          case 'calfR': return setRot(role, 1.06, 0, 0, out);
          case 'footL': return setRot(role, -0.36, 0, 0, out);
          case 'footR': return setRot(role, -0.32, 0, 0, out);
          case 'upperArmL': return setRot(role, -0.25, 0, -0.1, out);
          case 'upperArmR': return setRot(role, -0.2, 0, 0.1, out);
          case 'lowerArmL': return setRot(role, -0.65, 0, 0, out);
          case 'lowerArmR': return setRot(role, -0.72, 0, 0, out);
          default: return false;
        }
      },
      (_p, out, rest) => {
        out.set(rest.x, rest.y, rest.z - 0.29);
      },
    ),
  );

  clips.set('CrouchWalk', buildGait('CrouchWalk', 1.24, 0.34, 0.56, 0.2, 0.42, 0.52, 0.32, 0.05, 0.022, 0.42, 0.02));

  // =========================================================================
  // 7. TRAVERSAL: VAULT & CLIMB LEDGE
  // =========================================================================
  clips.set(
    'Vault',
    sampleClip(
      'Vault',
      0.62,
      20,
      (p, role, out) => {
        const k = Math.sin(p * Math.PI);
        const swingSide = Math.sin(Math.min(1, p * 1.1) * Math.PI);
        switch (role) {
          case 'pelvis': return setRot(role, 0.42 * k, 0.24 * swingSide, -0.26 * k, out);
          case 'spine1': return setRot(role, 0.32 * k, -0.18 * swingSide, 0.2 * k, out);
          case 'upperArmL': return setRot(role, -1.25 * k, 0, -0.12, out);
          case 'lowerArmL': return setRot(role, -0.45 * k, 0, 0, out);
          case 'upperArmR': return setRot(role, -0.65 * k, 0, 0.22, out);
          case 'thighL': return setRot(role, biasL - 1.12 * k, 0, 0.18 * k, out);
          case 'thighR': return setRot(role, biasR - 0.88 * k, 0, 0.24 * k, out);
          case 'calfL': return setRot(role, 1.38 * k, 0, 0, out);
          case 'calfR': return setRot(role, 1.24 * k, 0, 0, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        const lift = Math.sin(p * Math.PI) * 0.22;
        out.set(rest.x, rest.y, rest.z + lift);
      },
    ),
  );

  clips.set(
    'ClimbLedge',
    sampleClip(
      'ClimbLedge',
      0.92,
      24,
      (p, role, out) => {
        // Phase 0..0.4 reach/grab, 0.4..0.75 pull-up & knee swing, 0.75..1 stand recovery
        const reach = p < 0.45 ? p / 0.45 : Math.max(0, 1 - (p - 0.45) / 0.55);
        const pull = p < 0.3 ? 0 : Math.sin(Math.min(1, (p - 0.3) / 0.55) * Math.PI);
        switch (role) {
          case 'spine1': return setRot(role, 0.34 * pull + 0.12 * reach, 0, 0, out);
          case 'upperArmL': return setRot(role, -2.05 * reach - 0.75 * pull, 0, -0.18, out);
          case 'upperArmR': return setRot(role, -2.05 * reach - 0.75 * pull, 0, 0.18, out);
          case 'lowerArmL': return setRot(role, -0.35 * reach - 1.15 * pull, 0, 0, out);
          case 'lowerArmR': return setRot(role, -0.35 * reach - 1.15 * pull, 0, 0, out);
          case 'thighL': return setRot(role, biasL - 1.25 * pull, 0, 0.08, out);
          case 'calfL': return setRot(role, 1.55 * pull, 0, 0, out);
          case 'thighR': return setRot(role, biasR - 0.42 * pull, 0, -0.06, out);
          case 'calfR': return setRot(role, 0.68 * pull, 0, 0, out);
          default: return false;
        }
      },
      (p, out, rest) => {
        const drop = p < 0.4 ? Math.sin((p / 0.4) * Math.PI) * -0.12 : 0;
        out.set(rest.x, rest.y, rest.z + drop);
      },
    ),
  );

  // =========================================================================
  // 8. INTERACT
  // =========================================================================
  clips.set(
    'Interact',
    sampleClip('Interact', 1.4, 16, (p, role, out) => {
      const k = Math.sin(Math.min(1, p * 1.12) * Math.PI);
      switch (role) {
        case 'spine1': return setRot(role, 0.14 * k, -0.12 * k, 0, out);
        case 'upperArmR': return setRot(role, -1.04 * k, 0.12 * k, 0.14, out);
        case 'lowerArmR': return setRot(role, -0.38 * k, 0, 0, out);
        case 'neck': return setRot(role, -0.1 * k, 0, 0, out);
        default: return false;
      }
    }),
  );

  return clips;
}
