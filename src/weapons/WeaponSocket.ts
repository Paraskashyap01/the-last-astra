import * as THREE from 'three';
import { BOW_SOCKET_OFFSETS, WeaponSocketName } from '../config/WeaponSocketOffsets';
import { HumanoidRigMap } from '../player/HumanoidRig';

export interface DiscoveredSockets {
  bones: Partial<Record<WeaponSocketName, THREE.Object3D>>;
  pivots: Partial<Record<WeaponSocketName, THREE.Group>>;
  /** Character root for computing clean local-offset axes */
  characterRoot: THREE.Object3D;
}

const FINGER_NAMES_L = [
  'index_01_l', 'index_02_l', 'index_03_l',
  'middle_01_l', 'middle_02_l', 'middle_03_l',
  'ring_01_l', 'ring_02_l', 'ring_03_l',
  'pinky_01_l', 'pinky_02_l', 'pinky_03_l',
  'thumb_01_l', 'thumb_02_l',
];

const FINGER_NAMES_R = [
  'index_01_r', 'index_02_r', 'index_03_r',
  'middle_01_r', 'middle_02_r', 'middle_03_r',
  'ring_01_r', 'ring_02_r', 'ring_03_r',
  'pinky_01_r', 'pinky_02_r', 'pinky_03_r',
  'thumb_01_r', 'thumb_02_r',
];

export interface FingerBoneEntry {
  bone: THREE.Object3D;
  name: string;
  qLRest: THREE.Quaternion;
  isThumb: boolean;
}

/**
 * Dynamically discovers real bones for weapon sockets and finger joints from Veer's skeleton.
 * Never assumes hardcoded bone indices or fails when a bone name varies.
 */
export function buildWeaponSockets(rigMap: HumanoidRigMap): DiscoveredSockets {
  const byRole = rigMap.bones;

  const findFallback = (names: string[]): THREE.Object3D | undefined => {
    for (const n of names) {
      const found = rigMap.root.getObjectByName(n);
      if (found) return found;
    }
    return undefined;
  };

  const handL = byRole.handL?.bone ?? findFallback(['hand_l', 'LeftHand', 'Hand_L']);
  const handR = byRole.handR?.bone ?? findFallback(['hand_r', 'RightHand', 'Hand_R']);
  const spine = byRole.spine3?.bone ?? byRole.spine2?.bone ?? findFallback(['spine_03', 'Spine2', 'Chest']);
  const pelvis = byRole.pelvis?.bone ?? findFallback(['pelvis', 'Hips', 'hips']);

  const bones: Partial<Record<WeaponSocketName, THREE.Object3D>> = {
    LEFT_HAND: handL,
    RIGHT_HAND: handR,
    BACK: spine,
    WAIST: pelvis,
  };

  const pivots: Partial<Record<WeaponSocketName, THREE.Group>> = {};

  // Pre-build socket pivot metadata children directly under the discovered skeleton bones
  const registerPivot = (socketName: WeaponSocketName, parent?: THREE.Object3D) => {
    if (!parent) return;
    const existing = parent.getObjectByName(`socket_${socketName}`);
    if (existing && (existing as THREE.Group).isGroup) {
      pivots[socketName] = existing as THREE.Group;
      return;
    }
    const pivot = new THREE.Group();
    pivot.name = `socket_${socketName}`;
    // Compensate for UE/Quaternius parent world-scale so offset reads naturally
    pivot.userData.offset = BOW_SOCKET_OFFSETS[socketName];
    parent.add(pivot);
    pivots[socketName] = pivot;
  };

  registerPivot('LEFT_HAND', handL);
  registerPivot('RIGHT_HAND', handR);
  registerPivot('BACK', spine);
  registerPivot('WAIST', pelvis);

  return { bones, pivots, characterRoot: rigMap.root };
}

/** Collects real finger bones for smooth hand-opening & bow-gripping animations */
export function discoverFingerBones(root: THREE.Object3D): {
  left: FingerBoneEntry[];
  right: FingerBoneEntry[];
} {
  const collect = (names: string[]): FingerBoneEntry[] => {
    const out: FingerBoneEntry[] = [];
    for (const n of names) {
      const bone = root.getObjectByName(n);
      if (bone) {
        out.push({
          bone,
          name: n,
          qLRest: bone.quaternion.clone().normalize(),
          isThumb: n.startsWith('thumb_'),
        });
      }
    }
    return out;
  };
  return {
    left: collect(FINGER_NAMES_L),
    right: collect(FINGER_NAMES_R),
  };
}
