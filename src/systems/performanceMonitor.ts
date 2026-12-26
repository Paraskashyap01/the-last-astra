import { GraphicsPreset } from '../types/game';

/**
 * Tracks smoothed frame times and advises lowering expensive effects
 * if performance remains below target for sustained intervals.
 */
export class AdaptivePerformanceMonitor {
  private sampleCount = 0;
  private accumTime = 0;
  private lowFpsStreak = 0;
  private cooldown = 0;
  private onSuggestDowngrade?: (next: GraphicsPreset) => void;
  private currentPreset: GraphicsPreset;

  constructor(
    initialPreset: GraphicsPreset,
    onSuggestDowngrade?: (next: GraphicsPreset) => void,
  ) {
    this.currentPreset = initialPreset;
    this.onSuggestDowngrade = onSuggestDowngrade;
  }

  setPreset(preset: GraphicsPreset): void {
    this.currentPreset = preset;
    this.lowFpsStreak = 0;
    this.cooldown = 4;
  }

  tick(delta: number, isSoftwareGl: boolean): void {
    if (isSoftwareGl || !this.onSuggestDowngrade) return;
    if (this.cooldown > 0) {
      this.cooldown -= delta;
      return;
    }
    if (delta <= 0 || delta > 0.5) return;

    this.accumTime += delta;
    this.sampleCount += 1;

    if (this.accumTime >= 2.0) {
      const avgFps = this.sampleCount / this.accumTime;
      this.sampleCount = 0;
      this.accumTime = 0;

      if (avgFps < 26) {
        this.lowFpsStreak += 1;
        if (this.lowFpsStreak >= 2) {
          const order: GraphicsPreset[] = ['ultra', 'high', 'medium', 'low'];
          const idx = order.indexOf(this.currentPreset);
          if (idx >= 0 && idx < order.length - 1) {
            const next = order[idx + 1];
            this.currentPreset = next;
            this.lowFpsStreak = 0;
            this.cooldown = 6;
            this.onSuggestDowngrade(next);
          }
        }
      } else {
        this.lowFpsStreak = 0;
      }
    }
  }
}
