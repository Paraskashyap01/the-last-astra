import { LoadingProgress } from '../types/game';
import {
  getAntiqueGoldTextures,
  getCarvedReliefTextures,
  getContactShadowTexture,
  getGlowParticleTexture,
  getSandstoneTextures,
  getTempleFloorTextures,
} from '../utils/textures';

type ProgressCallback = (state: LoadingProgress) => void;

/**
 * Staged asset initialization manager.
 * Generates all procedural PBR maps ahead of reveal so the first rendered frame
 * has zero stalls and zero external 404 requests.
 */
export async function initializeSceneAssets(onProgress: ProgressCallback): Promise<void> {
  const yieldFrame = () => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

  const steps: Array<{ label: string; pct: number; task: () => void }> = [
    {
      label: 'Carving Himalayan sandstone strata',
      pct: 20,
      task: () => {
        getSandstoneTextures(1, 2);
        getSandstoneTextures(2, 1);
      },
    },
    {
      label: 'Inscribing temple relief friezes',
      pct: 40,
      task: () => {
        getCarvedReliefTextures(2, 1);
      },
    },
    {
      label: 'Weathering sanctuary flagstones',
      pct: 58,
      task: () => {
        getTempleFloorTextures(4, 4);
      },
    },
    {
      label: 'Forging antique gold and bronze finishes',
      pct: 76,
      task: () => {
        getAntiqueGoldTextures();
      },
    },
    {
      label: 'Preparing atmospheric sprites and shadows',
      pct: 90,
      task: () => {
        getGlowParticleTexture();
        getContactShadowTexture();
      },
    },
    {
      label: 'Awakening the mountain sanctuary',
      pct: 100,
      task: () => {},
    },
  ];

  for (const step of steps) {
    onProgress({ progress: step.pct, stage: step.label, ready: false });
    await yieldFrame();
    try {
      step.task();
    } catch {
      // Graceful fallback: scene materials still use solid calibrated PBR defaults
    }
    await new Promise((r) => window.setTimeout(r, 90));
  }

  onProgress({ progress: 100, stage: 'Ready', ready: true });
}
