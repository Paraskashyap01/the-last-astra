/**
 * Stamina system tuned for Phase 2.0 exploration:
 * Max 100 | Sprint drain 12/s | Dodge cost 20 | Regen 18/s after 1.0s delay
 */
export const STAMINA_CONFIG = {
  max: 100,
  sprintDrainPerSec: 12,
  dodgeCost: 20,
  regenPerSec: 18,
  regenDelaySec: 1.0,
  exhaustRecoveryThreshold: 18,
} as const;

export class PlayerStamina {
  public current: number = STAMINA_CONFIG.max;
  public readonly max: number = STAMINA_CONFIG.max;
  public exhausted = false;
  private regenDelayTimer = 0;

  public reset(): void {
    this.current = STAMINA_CONFIG.max;
    this.exhausted = false;
    this.regenDelayTimer = 0;
  }

  public canSprint(): boolean {
    return !this.exhausted && this.current > 2;
  }

  public canDodge(): boolean {
    return this.current >= STAMINA_CONFIG.dodgeCost;
  }

  public consumeDodge(): boolean {
    if (!this.canDodge()) return false;
    this.current = Math.max(0, this.current - STAMINA_CONFIG.dodgeCost);
    this.regenDelayTimer = STAMINA_CONFIG.regenDelaySec;
    if (this.current <= 0.1) this.exhausted = true;
    return true;
  }

  public update(dt: number, isSprinting: boolean): void {
    if (isSprinting) {
      this.current = Math.max(0, this.current - STAMINA_CONFIG.sprintDrainPerSec * dt);
      this.regenDelayTimer = STAMINA_CONFIG.regenDelaySec;
      if (this.current <= 0.1) {
        this.exhausted = true;
      }
      return;
    }

    if (this.regenDelayTimer > 0) {
      this.regenDelayTimer = Math.max(0, this.regenDelayTimer - dt);
      return;
    }

    if (this.current < this.max) {
      this.current = Math.min(this.max, this.current + STAMINA_CONFIG.regenPerSec * dt);
      if (this.exhausted && this.current >= STAMINA_CONFIG.exhaustRecoveryThreshold) {
        this.exhausted = false;
      }
    }
  }
}
