import { useCallback, useEffect, useState } from 'react';
import { GameSettings, GraphicsPreset } from '../types/game';
import {
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  loadSavedSettings,
  saveSettings,
} from '../config/settings';
import { soundEngine } from '../audio/SoundEngine';

export function useSettings() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());

  useEffect(() => {
    saveSettings(settings);
    soundEngine.setVolume(settings.volume);
    soundEngine.setMuted(settings.muted);
  }, [settings]);

  useEffect(() => {
    const onFsChange = () => {
      const isFs = Boolean(document.fullscreenElement);
      setSettings((prev) => (prev.fullscreen === isFs ? prev : { ...prev, fullscreen: isFs }));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const updateSetting = useCallback(
    <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const applyPreset = useCallback((preset: GraphicsPreset) => {
    const p = GRAPHICS_PRESETS[preset];
    setSettings((prev) => ({
      ...prev,
      preset,
      renderScale: p.renderScale,
      shadowQuality: p.shadowQuality,
      antiAliasing: p.antiAliasing,
      bloom: p.bloom,
      particleDensity: p.particleDensity,
    }));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if iframe disallows fullscreen
    }
  }, []);

  const toggleMute = useCallback(() => {
    soundEngine.unlock();
    setSettings((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const resetDefaults = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS, fullscreen: Boolean(document.fullscreenElement) });
  }, []);

  return {
    settings,
    updateSetting,
    applyPreset,
    toggleFullscreen,
    toggleMute,
    resetDefaults,
  };
}
