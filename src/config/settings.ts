import { GameSettings, GraphicsPreset, PresetConfig } from '../types/game';

export const SETTINGS_STORAGE_KEY = 'the_last_astra_settings_v1';
export const SAVE_DATA_KEY = 'the_last_astra_save_v1';

export const GRAPHICS_PRESETS: Record<GraphicsPreset, PresetConfig> = {
  low: {
    renderScale: 0.75,
    shadowQuality: 'low',
    antiAliasing: false,
    bloom: false,
    particleDensity: 'low',
    enableDOF: false,
    shadowMapSize: 512,
    particleMultiplier: 0.35,
    fogLayers: 2,
    grassCount: 160,
    leafCount: 40,
  },
  medium: {
    renderScale: 0.9,
    shadowQuality: 'medium',
    antiAliasing: true,
    bloom: true,
    particleDensity: 'medium',
    enableDOF: false,
    shadowMapSize: 1024,
    particleMultiplier: 0.65,
    fogLayers: 3,
    grassCount: 300,
    leafCount: 80,
  },
  high: {
    renderScale: 1.0,
    shadowQuality: 'high',
    antiAliasing: true,
    bloom: true,
    particleDensity: 'high',
    enableDOF: true,
    shadowMapSize: 2048,
    particleMultiplier: 1.0,
    fogLayers: 4,
    grassCount: 460,
    leafCount: 120,
  },
  ultra: {
    renderScale: 1.15,
    shadowQuality: 'high',
    antiAliasing: true,
    bloom: true,
    particleDensity: 'ultra',
    enableDOF: true,
    shadowMapSize: 2048,
    particleMultiplier: 1.35,
    fogLayers: 5,
    grassCount: 620,
    leafCount: 160,
  },
};

export const PARTICLE_MULTIPLIERS = {
  low: 0.35,
  medium: 0.65,
  high: 1.0,
  ultra: 1.35,
} as const;

export const SHADOW_MAP_SIZES = {
  off: 0,
  low: 512,
  medium: 1024,
  high: 2048,
} as const;

export const DEFAULT_SETTINGS: GameSettings = {
  preset: 'high',
  renderScale: 1.0,
  shadowQuality: 'high',
  antiAliasing: true,
  bloom: true,
  particleDensity: 'high',
  volume: 0.72,
  muted: false,
  mouseSensitivity: 1.0,
  cameraShakeIntensity: 0.7,
  reducedFlash: false,
  subtitleLanguage: 'english',
  fullscreen: false,
};

export function loadSavedSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      preset:
        parsed.preset && parsed.preset in GRAPHICS_PRESETS
          ? parsed.preset
          : DEFAULT_SETTINGS.preset,
      renderScale:
        typeof parsed.renderScale === 'number'
          ? Math.min(1.5, Math.max(0.5, parsed.renderScale))
          : DEFAULT_SETTINGS.renderScale,
      shadowQuality:
        parsed.shadowQuality && parsed.shadowQuality in SHADOW_MAP_SIZES
          ? parsed.shadowQuality
          : DEFAULT_SETTINGS.shadowQuality,
      antiAliasing:
        typeof parsed.antiAliasing === 'boolean'
          ? parsed.antiAliasing
          : DEFAULT_SETTINGS.antiAliasing,
      bloom:
        typeof parsed.bloom === 'boolean'
          ? parsed.bloom
          : DEFAULT_SETTINGS.bloom,
      particleDensity:
        parsed.particleDensity && parsed.particleDensity in PARTICLE_MULTIPLIERS
          ? parsed.particleDensity
          : DEFAULT_SETTINGS.particleDensity,
      volume:
        typeof parsed.volume === 'number'
          ? Math.min(1, Math.max(0, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      muted:
        typeof parsed.muted === 'boolean'
          ? parsed.muted
          : DEFAULT_SETTINGS.muted,
      mouseSensitivity:
        typeof parsed.mouseSensitivity === 'number'
          ? Math.min(2, Math.max(0.2, parsed.mouseSensitivity))
          : DEFAULT_SETTINGS.mouseSensitivity,
      cameraShakeIntensity:
        typeof parsed.cameraShakeIntensity === 'number'
          ? Math.min(1, Math.max(0, parsed.cameraShakeIntensity))
          : DEFAULT_SETTINGS.cameraShakeIntensity,
      reducedFlash:
        typeof parsed.reducedFlash === 'boolean'
          ? parsed.reducedFlash
          : DEFAULT_SETTINGS.reducedFlash,
      subtitleLanguage:
        parsed.subtitleLanguage === 'english' ||
        parsed.subtitleLanguage === 'hindi' ||
        parsed.subtitleLanguage === 'off'
          ? parsed.subtitleLanguage
          : DEFAULT_SETTINGS.subtitleLanguage,
      fullscreen: false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    const { fullscreen: _fs, ...persisted } = settings;
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(persisted),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function hasSavedGameData(): boolean {
  try {
    return Boolean(window.localStorage.getItem(SAVE_DATA_KEY));
  } catch {
    return false;
  }
}
