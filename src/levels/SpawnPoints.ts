import { SurfaceType } from '../stores/playerStore';

/**
 * Spatial spawn points, interaction anchors, and surface material zones
 * for Chapter I — The Forgotten Temple (Garhwal Himalayas).
 */
export const TEMPLE_SPAWN = {
  /** Player starts on the South Entrance Causeway facing North toward the Sacred Altar & DIVYADHANU */
  position: [0.4, 0.06, 13.6] as const,
  /** Veer local +Z faces North (-Z) */
  playerYaw: Math.PI,
  /** Third-person camera sits behind player looking North (-Z) */
  cameraYaw: 0,
  cameraPitch: 0.16,
  /** Safety fall respawn threshold */
  fallRespawnY: -10.5,
} as const;

export const TEMPLE_LANDMARKS = {
  altarCenter: [0.72, 1.5, -1.75] as const,
  bowCenter: [0.72, 2.83, -1.75] as const,
  meditationChamber: [-19.8, 0, 0] as const,
  eastViewpoint: [21.2, 1.68, 0] as const,
  northOverlook: [0.45, -1.31, -17.5] as const,
  southGate: [0.4, 0, 21.5] as const,
} as const;

/** Determine approximate footstep surface type from player world XZ position */
export function getSurfaceAtPosition(x: number, z: number): SurfaceType {
  // Rainwater puddles on the main courtyard slab
  const puddles: Array<[number, number, number, number]> = [
    [-1.4, 1.85, 1.25, 0.9],
    [1.15, 2.85, 1.05, 0.7],
    [-2.9, -1.2, 1.15, 0.8],
    [3.65, -0.3, 0.9, 0.7],
  ];
  for (const [px, pz, rx, rz] of puddles) {
    const dx = (x - px) / rx;
    const dz = (z - pz) / rz;
    if (dx * dx + dz * dz <= 1.0) return 'water';
  }

  // Earthy garden beds & mossy margins
  if (z > 10 && Math.abs(x - 0.4) > 3.6) return 'grass';
  if (z > 10 && Math.abs(x - 0.4) > 2.9) return 'soil';

  // Broken stairs & cliffside rubble margins
  if ((x > 12 && x < 17.5) || (z < -10 && z > -13.5)) return 'gravel';

  // Default ancient temple stone flags
  return 'stone';
}
