/**
 * Shared spatial layout constants for THE LAST ASTRA main menu scene (Phase 1.1).
 *
 * Composition:
 * - Left third (negative X): shadowed weathered colonnade framing the menu stack over dark scrim.
 * - Center-right (x = 0.72, z = -1.75): Divine Bow floating above carved stone dais & luminous mandala.
 * - Right foreground/midground (x = 2.08, z = 2.05): Veer framed closer on the right, facing away toward the bow.
 * - Far background (-Z): Layered snow-capped Himalayan vista fading through cool aerial perspective.
 */

export const SCENE_LAYOUT = {
  platformY: 0,
  innerDaisY: 0.44,

  // Divine bow & sacred pedestal focal point (clean contrast in center-right)
  pedestalPos: [0.72, 0.44, -1.75] as const,
  pedestalTopY: 1.5, // 0.44 inner dais + 1.06 octagonal sacred altar
  bowBaseY: 2.83, // floats ~0.42m above pedestal top (lower tip ~1.92m, upper tip ~3.74m)

  // Veer positioned further toward the altar on the inner stone band (top at y=0.06)
  // so torso centers ~78% X, boots sit fully visible at ~88% Y with contact shadow, body height ~47%
  veerPos: [2.46, 0.056, 0.86] as const,
  // Local +Z faces directly toward the Divine Bow pedestal (back/sword/bun/sash face camera)
  veerYaw: Math.atan2(0.72 - 2.46, -1.75 - 0.86),

  // Main menu framing
  cameraMenuPos: [-0.92, 2.12, 6.45] as const,
  cameraMenuTarget: [0.35, 1.92, -1.55] as const,

  // Subtle intro glide-in
  cameraIntroStartPos: [-1.45, 2.48, 8.15] as const,
  cameraIntroStartTarget: [0.22, 2.0, -2.2] as const,

  // Fallback close-up zoom (actual camera dynamically calculates distance from DIVYADHANU Box3 & FOV)
  cameraZoomPos: [0.42, 2.88, 2.25] as const,
  cameraZoomTarget: [0.72, 2.88, -1.75] as const,

  // Sun low above the distant Himalayan pass (back-left-center so mountains & bow catch rim light)
  sunDirection: [-0.24, 0.145, -0.96] as const,
  sunPosition: [-24, 15, -96] as const,

  // Cool desaturated twilight aerial haze palette matching sky horizon blend
  fogColor: '#242c3e',
  skyHorizonColor: '#c9a68a',
  skyZenithColor: '#101829',
} as const;
