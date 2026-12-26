/**
 * Core weapon identity and elemental Astra configuration for DIVYADHANU.
 * Prepared for all eight legendary Astras — dormant in Phase 1.4 except the central golden divine core.
 */

export type AstraElementId =
  | 'agneyastra'
  | 'varunastra'
  | 'vayavyastra'
  | 'vajrastra'
  | 'nagastra'
  | 'garudastra'
  | 'pashupatastra'
  | 'brahmastra';

export interface AstraSlotConfig {
  id: AstraElementId;
  name: string;
  element: string;
  /** Unique geometric emblem type carved on the octagonal pedestal slot */
  symbol:
    | 'flame'
    | 'wave'
    | 'spiral'
    | 'bolt'
    | 'serpent'
    | 'wing'
    | 'trident'
    | 'lotus';
  /** Configurable energy color for future activation */
  energyColor: string;
  /** Dormant dark stone/crystal tint shown on the main menu */
  dormantColor: string;
  /** Active state flag (kept false in Phase 1.4 menu) */
  active: boolean;
}

export const DIVINE_WEAPON_IDENTITY = {
  name: 'DIVYADHANU',
  centralCoreColor: '#f6c45b',
  centralCoreHot: '#fff3cc',
  /** Physical weapon height in world space (approx. 1.7m limbs + ornate finials) */
  heightMeters: 1.82,
  /** Rest levitation gap above top rim of sacred pedestal */
  floatGapMeters: 0.42,
  /** Extra vertical rise during the 8-second awakening cinematic */
  awakeningRiseMeters: 0.2,
  /** Base pedestal height seated on inner dais top (y = 0.44) */
  pedestalHeightMeters: 1.06,
} as const;

export const EIGHT_ASTRA_SLOTS: readonly AstraSlotConfig[] = [
  {
    id: 'agneyastra',
    name: 'Agneyastra',
    element: 'Fire',
    symbol: 'flame',
    energyColor: '#ff6422',
    dormantColor: '#3a221c',
    active: false,
  },
  {
    id: 'varunastra',
    name: 'Varunastra',
    element: 'Water',
    symbol: 'wave',
    energyColor: '#2ea2ff',
    dormantColor: '#1b2b3a',
    active: false,
  },
  {
    id: 'vayavyastra',
    name: 'Vayavyastra',
    element: 'Wind',
    symbol: 'spiral',
    energyColor: '#8cdbc8',
    dormantColor: '#20312d',
    active: false,
  },
  {
    id: 'vajrastra',
    name: 'Vajrastra',
    element: 'Lightning',
    symbol: 'bolt',
    energyColor: '#87b4ff',
    dormantColor: '#23283d',
    active: false,
  },
  {
    id: 'nagastra',
    name: 'Nagastra',
    element: 'Serpent',
    symbol: 'serpent',
    energyColor: '#56c464',
    dormantColor: '#1f3021',
    active: false,
  },
  {
    id: 'garudastra',
    name: 'Garudastra',
    element: 'Celestial',
    symbol: 'wing',
    energyColor: '#ffd46b',
    dormantColor: '#362e1e',
    active: false,
  },
  {
    id: 'pashupatastra',
    name: 'Pashupatastra',
    element: 'Destruction',
    symbol: 'trident',
    energyColor: '#d94545',
    dormantColor: '#351d20',
    active: false,
  },
  {
    id: 'brahmastra',
    name: 'Brahmastra',
    element: 'Cosmic Energy',
    symbol: 'lotus',
    energyColor: '#d8b4ff',
    dormantColor: '#2d2438',
    active: false,
  },
] as const;

/** Timeline constants (seconds) for the 8-second Weapon Awakening cinematic */
export const AWAKENING_TIMELINE = {
  totalDuration: 8.0,
  /** 0-2s: menu fades, camera starts glide, ambient dims, crystal glows */
  phase1End: 2.0,
  /** 2-4s: mandala & pedestal light sequentially, crystal spins faster, bow rises 20cm */
  phase2End: 4.0,
  /** 4-6s: limb energy surges, string brightens, debris levitates, floor pulse, subtle shake */
  phase3End: 6.0,
  /** 6-8s: golden shockwave spreads, camera approaches awakened bow, smooth fade to Chapter I */
  chapterFadeStart: 6.9,
} as const;

/** Shared zero-allocation mutable state updated every frame by WeaponAwakening */
export interface AwakeningState {
  active: boolean;
  elapsed: number;
  /** 0..1 darkening of ambient fill during awakening */
  ambientDim: number;
  /** 0..1 central crystal energy surge */
  crystalGlow: number;
  /** 0..1 mandala sequential flow activation */
  mandalaGlow: number;
  /** 0..1 progressive sequential lighting around the octagonal pedestal */
  pedestalProgress: number;
  /** 0..1 upward bow levitation (x0.20m) */
  bowRise: number;
  /** 0..1 energy traveling along engraved limb channels */
  limbEnergy: number;
  /** 0..1 divine bowstring radiance */
  stringIntensity: number;
  /** 0..1 levitation of stone fragments */
  debrisLift: number;
  /** 0..1 expanding floor energy ring progress */
  floorPulse: number;
  /** 0..1 controlled golden temple shockwave progress */
  shockwave: number;
  /** 0..1 subtle cinematic camera shake amplitude */
  cameraShake: number;
  /** 0..1 overall camera progression (0=menu, 1=heroic close-up) */
  cameraProgress: number;
  /** 0..1 particle pull inward toward crystal */
  particleInwardPull: number;
  /** 0..1 torch flare response */
  torchResponse: number;
  /** 0..1 sequential torch extinguish override during Shot 4 */
  torchExtinguish: number;
  /** 0..1 temple bell dramatic sway amplitude */
  bellSwing: number;
  /** 0..1 ambient stone vibration during temple awakening */
  stoneVibrate: number;
  /** 0..1 golden energy wisps flowing from bow toward Veer */
  energyToVeer: number;
  /** 0..1 proximity activation (0 at >=10m, 1 at <=3m) */
  proximityFactor: number;
  /** 0..1 bow detachment flight factor (0 on pedestal, 1 attached in hand) */
  bowDetached: boolean;
  /** 0..1 overall forearm divine markings illumination */
  markingsGlow: number;
  /** 0..1 sealed ancient gate golden seam illumination */
  sealedGateGlow: number;
  /** 0..1 post-acquisition wind amplification factor */
  postWindBoost: number;
  /** 0..1 brief radial flash intensity (clamped & respectful of reducedFlash) */
  flashPulse: number;
}

export function createInitialAwakeningState(): AwakeningState {
  return {
    active: false,
    elapsed: 0,
    ambientDim: 0,
    crystalGlow: 0,
    mandalaGlow: 0,
    pedestalProgress: 0,
    bowRise: 0,
    limbEnergy: 0,
    stringIntensity: 0,
    debrisLift: 0,
    floorPulse: 0,
    shockwave: 0,
    cameraShake: 0,
    cameraProgress: 0,
    particleInwardPull: 0,
    torchResponse: 0,
    torchExtinguish: 0,
    bellSwing: 0,
    stoneVibrate: 0,
    energyToVeer: 0,
    proximityFactor: 0,
    bowDetached: false,
    markingsGlow: 0,
    sealedGateGlow: 0,
    postWindBoost: 0,
    flashPulse: 0,
  };
}

export function resetAwakeningState(target: AwakeningState): void {
  target.active = false;
  target.elapsed = 0;
  target.ambientDim = 0;
  target.crystalGlow = 0;
  target.mandalaGlow = 0;
  target.pedestalProgress = 0;
  target.bowRise = 0;
  target.limbEnergy = 0;
  target.stringIntensity = 0;
  target.debrisLift = 0;
  target.floorPulse = 0;
  target.shockwave = 0;
  target.cameraShake = 0;
  target.cameraProgress = 0;
  target.particleInwardPull = 0;
  target.torchResponse = 0;
  target.torchExtinguish = 0;
  target.bellSwing = 0;
  target.stoneVibrate = 0;
  target.energyToVeer = 0;
  target.proximityFactor = 0;
  target.bowDetached = false;
  target.markingsGlow = 0;
  target.sealedGateGlow = 0;
  target.postWindBoost = 0;
  target.flashPulse = 0;
}
