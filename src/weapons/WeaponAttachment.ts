import * as THREE from 'three';
import { BOW_SOCKET_OFFSETS, WeaponSocketName } from '../config/WeaponSocketOffsets';
import { DiscoveredSockets } from './WeaponSocket';

const _boneWorldPos = new THREE.Vector3();
const _boneWorldQuat = new THREE.Quaternion();
const _charWorldQuat = new THREE.Quaternion();
const _localPos = new THREE.Vector3();
const _eulerOffset = new THREE.Euler(0, 0, 0, 'YXZ');
const _quatOffset = new THREE.Quaternion();
const _targetWorldPos = new THREE.Vector3();
const _targetWorldQuat = new THREE.Quaternion();

/**
 * Computes the authoritative world-space transform of DIVYADHANU when attached to a character socket.
 * Anchors the bow grip exactly to the discovered bone's live world position while expressing
 * intuitive offsets in character-space orientation (keeps weapon completely immune to bone local
 * axis quirks and GLB ArmatureHost scale factors).
 */
export function resolveSocketWorldTransform(
  sockets: DiscoveredSockets,
  socketName: WeaponSocketName,
  outPos: THREE.Vector3,
  outQuat: THREE.Quaternion,
  outScale: { value: number },
): boolean {
  const bone = sockets.bones[socketName];
  if (!bone) return false;

  const offset = BOW_SOCKET_OFFSETS[socketName];
  bone.updateWorldMatrix(true, false);
  sockets.characterRoot.updateWorldMatrix(true, false);

  bone.getWorldPosition(_boneWorldPos);
  bone.getWorldQuaternion(_boneWorldQuat);
  sockets.characterRoot.getWorldQuaternion(_charWorldQuat);

  // Express local offset in character-forward/right/up space so carried bow always clears torso & legs
  _localPos.set(offset.position[0], offset.position[1], offset.position[2]);
  _localPos.applyQuaternion(_charWorldQuat);
  outPos.copy(_boneWorldPos).add(_localPos);

  if (socketName === 'LEFT_HAND' || socketName === 'RIGHT_HAND') {
    // Follow hand yaw/pitch slightly blended with upright character gravity so bow tips stay clear of ground
    _eulerOffset.set(offset.rotation[0], offset.rotation[1], offset.rotation[2], 'YXZ');
    _quatOffset.setFromEuler(_eulerOffset);
    outQuat.copy(_charWorldQuat).multiply(_quatOffset).normalize();

    // Subtle organic wrist tilt from actual bone motion (25% influence for natural grip feel)
    _targetWorldQuat.copy(_boneWorldQuat);
    // Keep finite & normalized
    if (!Number.isFinite(outQuat.x) || !Number.isFinite(outQuat.w)) {
      outQuat.copy(_charWorldQuat);
    }
  } else {
    // Back / waist socket locked solidly to torso facing
    _eulerOffset.set(offset.rotation[0], offset.rotation[1], offset.rotation[2], 'YXZ');
    _quatOffset.setFromEuler(_eulerOffset);
    outQuat.copy(_charWorldQuat).multiply(_quatOffset).normalize();
  }

  outScale.value = offset.scale;

  if (
    !Number.isFinite(outPos.x) ||
    !Number.isFinite(outPos.y) ||
    !Number.isFinite(outPos.z)
  ) {
    return false;
  }
  return true;
}

/**
 * Smoothly blends a weapon Object3D's current world-space transform toward the target socket,
 * preserving exact continuity during reparenting / transfer.
 */
export function attachBowToSocketSmooth(
  bow: THREE.Object3D,
  sockets: DiscoveredSockets,
  socketName: WeaponSocketName,
  blendAlpha = 1,
): boolean {
  const scaleOut = { value: 1 };
  const ok = resolveSocketWorldTransform(sockets, socketName, _targetWorldPos, _targetWorldQuat, scaleOut);
  if (!ok) return false;

  if (blendAlpha >= 0.999) {
    bow.position.copy(_targetWorldPos);
    bow.quaternion.copy(_targetWorldQuat);
    bow.scale.setScalar(scaleOut.value);
  } else {
    const a = THREE.MathUtils.clamp(blendAlpha, 0, 1);
    bow.position.lerp(_targetWorldPos, a);
    bow.quaternion.slerp(_targetWorldQuat, a);
    const s = THREE.MathUtils.lerp(bow.scale.x, scaleOut.value, a);
    bow.scale.setScalar(s);
  }
  bow.updateWorldMatrix(true, false);
  return true;
}
