/**
 * Configurable transform offsets for DIVYADHANU across every supported weapon socket.
 * Tuned for Veer's Quaternius/UE5 rig where bones sit inside a -90° rotated ArmatureHost.
 * All scales compensate for the parent character scale (0.968) to preserve real-world 1.82m bow height.
 */

export type WeaponSocketName =
  | 'LEFT_HAND'
  | 'RIGHT_HAND'
  | 'BACK'
  | 'WAIST'
  | 'WORLD'
  | 'PEDESTAL';

export interface SocketOffset {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}

/**
 * Note on hand_l local space (ArmatureHost rotated -90° on X, scale 0.01/0.968 inside GLB):
 * We resolve bone-space world orientation cleanly in WeaponAttachment using a neutral grip pivot
 * child under the socket bone calibrated from the character's rest pose, so these offsets stay
 * intuitive in character-forward (+Z), character-up (+Y), character-right (+X) meters/radians!
 */
export const BOW_SOCKET_OFFSETS: Record<WeaponSocketName, SocketOffset> = {
  LEFT_HAND: {
    // Bow grip seated firmly inside closed left palm, stave upright with slight heroic cant
    position: [0.02, -0.02, 0.04],
    rotation: [0.16, Math.PI * 0.5, -0.14],
    scale: 0.78, // Slightly compact 1.42m carried silhouette so tips never clip ground
  },
  RIGHT_HAND: {
    // Reserved for future drawing/inspection states
    position: [-0.02, -0.02, 0.04],
    rotation: [0.16, -Math.PI * 0.5, 0.14],
    scale: 0.78,
  },
  BACK: {
    // Diagonal carry slung across the back clear of the talwar scabbard & saffron sash
    position: [-0.1, 0.18, -0.22],
    rotation: [0.22, 0.14, 0.58],
    scale: 0.78,
  },
  WAIST: {
    // Prepared offset for future secondary weapons/relics
    position: [-0.24, -0.04, 0.02],
    rotation: [0.4, 0.2, 0.1],
    scale: 0.72,
  },
  WORLD: {
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: 1.0,
  },
  PEDESTAL: {
    position: [0, 0, 0],
    rotation: [0, 0.42, 0.09],
    scale: 1.0,
  },
};

export type MarkingsIntensityState = 'DORMANT' | 'ACTIVE' | 'CHARGING' | 'ULTIMATE';

export const MARKINGS_STATE_INTENSITY: Record<MarkingsIntensityState, number> = {
  DORMANT: 0.28,
  ACTIVE: 0.72,
  CHARGING: 1.15,
  ULTIMATE: 1.75,
};
