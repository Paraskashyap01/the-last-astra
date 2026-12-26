export type MenuScreen =
  | 'title'
  | 'transitioning'
  | 'chapter_intro'
  | 'chapters'
  | 'settings'
  | 'credits'
  | 'exit_confirm'
  | 'exited';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';

export type ParticleDensity = 'low' | 'medium' | 'high' | 'ultra';

export type SubtitleLanguage = 'english' | 'hindi' | 'off';

export interface GameSettings {
  preset: GraphicsPreset;
  renderScale: number; // 0.5 - 1.5
  shadowQuality: ShadowQuality;
  antiAliasing: boolean;
  bloom: boolean;
  particleDensity: ParticleDensity;
  volume: number; // 0 - 1
  muted: boolean;
  mouseSensitivity: number; // 0.2 - 2.0
  cameraShakeIntensity: number; // 0 - 1
  reducedFlash: boolean;
  subtitleLanguage: SubtitleLanguage;
  fullscreen: boolean;
}

export interface PresetConfig {
  renderScale: number;
  shadowQuality: ShadowQuality;
  antiAliasing: boolean;
  bloom: boolean;
  particleDensity: ParticleDensity;
  enableDOF: boolean;
  shadowMapSize: number;
  particleMultiplier: number;
  fogLayers: number;
  grassCount: number;
  leafCount: number;
}

export interface ChapterInfo {
  number: number;
  roman: string;
  title: string;
  subtitle: string;
  location: string;
  description: string;
  unlocked: boolean;
}

export interface LoadingProgress {
  progress: number; // 0..100
  stage: string;
  ready: boolean;
}
