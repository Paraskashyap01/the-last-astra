export const CAMERA_SETTINGS = {
  defaultDistance: 3.3,
  minDistance: 1.5,
  maxDistance: 6.0,
  targetHeightStand: 1.45,
  targetHeightCrouch: 1.05,
  shoulderOffset: 0.5,
  baseFov: 60,
  sprintFovBoost: 8, // 60° normal -> 68° sprinting
  minPitch: -0.45,
  maxPitch: 1.05,
  mouseYawSpeed: 0.0028,
  mousePitchSpeed: 0.0024,
  followSmoothness: 11.5,
  shoulderSmoothness: 9.5,
  zoomSmoothness: 9.0,
  fovSmoothness: 5.5,
  collisionMargin: 0.28,
} as const;
