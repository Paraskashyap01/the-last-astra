import * as THREE from 'three';

/**
 * Standard humanoid joint roles mapped dynamically to Veer's actual GLB skeleton
 * (Quaternius Universal Base / UE5 naming convention).
 * Preserves the original bind pose and skin weights — stores rest transforms separately.
 */
export type HumanoidBoneRole =
  | 'root'
  | 'pelvis'
  | 'spine1'
  | 'spine2'
  | 'spine3'
  | 'neck'
  | 'head'
  | 'clavicleL'
  | 'upperArmL'
  | 'lowerArmL'
  | 'handL'
  | 'clavicleR'
  | 'upperArmR'
  | 'lowerArmR'
  | 'handR'
  | 'thighL'
  | 'calfL'
  | 'footL'
  | 'toeL'
  | 'thighR'
  | 'calfR'
  | 'footR'
  | 'toeR';

const ROLE_CANDIDATES: Record<HumanoidBoneRole, string[]> = {
  root: ['root', 'Root', 'Armature'],
  pelvis: ['pelvis', 'Hips', 'hips'],
  spine1: ['spine_01', 'Spine', 'spine'],
  spine2: ['spine_02', 'Spine1', 'spine1'],
  spine3: ['spine_03', 'Spine2', 'Chest'],
  neck: ['neck_01', 'Neck', 'neck'],
  head: ['Head', 'head'],
  clavicleL: ['clavicle_l', 'LeftShoulder'],
  upperArmL: ['upperarm_l', 'LeftArm'],
  lowerArmL: ['lowerarm_l', 'LeftForeArm'],
  handL: ['hand_l', 'LeftHand'],
  clavicleR: ['clavicle_r', 'RightShoulder'],
  upperArmR: ['upperarm_r', 'RightArm'],
  lowerArmR: ['lowerarm_r', 'RightForeArm'],
  handR: ['hand_r', 'RightHand'],
  thighL: ['thigh_l', 'LeftUpLeg'],
  calfL: ['calf_l', 'LeftLeg'],
  footL: ['foot_l', 'LeftFoot'],
  toeL: ['ball_l', 'LeftToeBase'],
  thighR: ['thigh_r', 'RightUpLeg'],
  calfR: ['calf_r', 'RightLeg'],
  footR: ['foot_r', 'RightFoot'],
  toeR: ['ball_r', 'RightToeBase'],
};

export interface BoneRestEntry {
  role: HumanoidBoneRole;
  bone: THREE.Object3D;
  name: string;
  qWRest: THREE.Quaternion;
  qLRest: THREE.Quaternion;
  pLRest: THREE.Vector3;
}

export interface HumanoidRigMap {
  root: THREE.Object3D;
  bones: Partial<Record<HumanoidBoneRole, BoneRestEntry>>;
  byName: Map<string, BoneRestEntry>;
  /** Exact measured segment lengths in character-local units (before gameplay scale) */
  thighLength: number;
  calfLength: number;
  /** Left/right thigh rest tilt toward +Z so locomotion gaits stay symmetric */
  biasThighL: number;
  biasThighR: number;
  /** True if GLB ArmatureHost rotates local Z up (Quaternius/UE5 FBX export) */
  zUpPelvis: boolean;
}

/**
 * Audits a loaded character scene and constructs a reusable HumanoidRigMap.
 * MUST be called BEFORE starting AnimationMixer playback so rest poses remain pure.
 */
export function buildHumanoidRigMap(root: THREE.Object3D): HumanoidRigMap {
  root.updateMatrixWorld(true);

  const bonesByName = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj.name && !bonesByName.has(obj.name)) {
      bonesByName.set(obj.name, obj);
    }
  });

  const bones: Partial<Record<HumanoidBoneRole, BoneRestEntry>> = {};
  const byName = new Map<string, BoneRestEntry>();

  (Object.keys(ROLE_CANDIDATES) as HumanoidBoneRole[]).forEach((role) => {
    for (const candidate of ROLE_CANDIDATES[role]) {
      const obj = bonesByName.get(candidate);
      if (obj) {
        const qWRest = new THREE.Quaternion();
        obj.getWorldQuaternion(qWRest);
        const entry: BoneRestEntry = {
          role,
          bone: obj,
          name: obj.name,
          qWRest: qWRest.normalize(),
          qLRest: obj.quaternion.clone().normalize(),
          pLRest: obj.position.clone(),
        };
        bones[role] = entry;
        byName.set(obj.name, entry);
        break;
      }
    }
  });

  // Measure actual leg segment lengths from world positions
  const distBetween = (a?: BoneRestEntry, b?: BoneRestEntry, fallback = 0.44): number => {
    if (!a || !b) return fallback;
    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    a.bone.getWorldPosition(va);
    b.bone.getWorldPosition(vb);
    const d = va.distanceTo(vb);
    return Number.isFinite(d) && d > 0.1 ? d : fallback;
  };

  const thighLength =
    (distBetween(bones.thighL, bones.calfL, 0.429) +
      distBetween(bones.thighR, bones.calfR, 0.429)) *
    0.5;
  const calfLength =
    (distBetween(bones.calfL, bones.footL, 0.459) +
      distBetween(bones.calfR, bones.footR, 0.459)) *
    0.5;

  const legPitchBias = (thigh?: BoneRestEntry, calf?: BoneRestEntry): number => {
    if (!thigh || !calf) return 0;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    thigh.bone.getWorldPosition(a);
    calf.bone.getWorldPosition(b);
    const v = b.sub(a).normalize();
    return Math.atan2(v.z, Math.max(0.05, -v.y)) * 0.85;
  };

  const pelvis = bones.pelvis;
  const zUpPelvis = Boolean(pelvis && Math.abs(pelvis.pLRest.z) > Math.abs(pelvis.pLRest.y));

  return {
    root,
    bones,
    byName,
    thighLength,
    calfLength,
    biasThighL: legPitchBias(bones.thighL, bones.calfL),
    biasThighR: legPitchBias(bones.thighR, bones.calfR),
    zUpPelvis,
  };
}

const _qEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qDelta = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _qTmp = new THREE.Quaternion();

/**
 * Converts a desired character-world Euler delta (rx, ry, rz) into a bone-local quaternion:
 *   qL_new = qL_rest * qW_rest^-1 * qDeltaWorld * qW_rest
 * Guaranteed finite & normalized.
 */
export function buildLocalQuatFromWorldDelta(
  entry: BoneRestEntry,
  rx: number,
  ry: number,
  rz: number,
  out: THREE.Quaternion,
): THREE.Quaternion {
  _qEuler.set(rx, ry, rz, 'YXZ');
  _qDelta.setFromEuler(_qEuler);
  _qInv.copy(entry.qWRest).invert();
  _qTmp.copy(_qInv).multiply(_qDelta).multiply(entry.qWRest);
  out.copy(entry.qLRest).multiply(_qTmp).normalize();
  if (!Number.isFinite(out.x) || !Number.isFinite(out.y) || !Number.isFinite(out.z) || !Number.isFinite(out.w)) {
    out.copy(entry.qLRest).normalize();
  }
  return out;
}

/**
 * Applies a world-space rotation quaternion directly onto a bone preserving parent hierarchy.
 */
export function applyWorldQuatToBone(
  bone: THREE.Object3D,
  desiredWorldQuat: THREE.Quaternion,
  parentWorldQuatScratch: THREE.Quaternion,
): void {
  if (bone.parent) {
    bone.parent.getWorldQuaternion(parentWorldQuatScratch);
    parentWorldQuatScratch.invert();
    bone.quaternion.copy(parentWorldQuatScratch).multiply(desiredWorldQuat).normalize();
  } else {
    bone.quaternion.copy(desiredWorldQuat).normalize();
  }
  if (!Number.isFinite(bone.quaternion.x) || !Number.isFinite(bone.quaternion.w)) {
    bone.quaternion.identity();
  }
}
