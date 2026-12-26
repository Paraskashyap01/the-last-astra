/**
 * Lightweight singleton coordinator managing active cinematic state,
 * skip hold progress, and clean error-safe restoration hooks.
 */
class CinematicDirector {
  public activeId: string | null = null;
  public elapsed = 0;
  public duration = 0;
  private finalizeCb: (() => void) | null = null;

  public begin(id: string, duration: number, onFinalize: () => void): void {
    this.activeId = id;
    this.elapsed = 0;
    this.duration = duration;
    this.finalizeCb = onFinalize;
  }

  public updateElapsed(elapsed: number): void {
    this.elapsed = elapsed;
  }

  public requestSkip(): void {
    const cb = this.finalizeCb;
    this.activeId = null;
    this.finalizeCb = null;
    this.elapsed = 0;
    this.duration = 0;
    cb?.();
  }

  public clear(): void {
    this.activeId = null;
    this.finalizeCb = null;
    this.elapsed = 0;
    this.duration = 0;
  }
}

export const cinematicDirector = new CinematicDirector();
