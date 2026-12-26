/**
 * Reusable deterministic timeline engine driven by elapsed simulation time.
 * Fires timed events strictly once per playback without disconnected setTimeout calls.
 */

export interface TimelineEvent {
  id: string;
  time: number;
  handler: () => void;
}

export class CinematicTimeline {
  public elapsed = 0;
  public readonly duration: number;
  private events: TimelineEvent[] = [];
  private fired = new Set<string>();
  private running = false;

  constructor(duration: number, events: TimelineEvent[] = []) {
    this.duration = Math.max(0.01, duration);
    this.events = [...events].sort((a, b) => a.time - b.time);
  }

  public start(): void {
    this.elapsed = 0;
    this.fired.clear();
    this.running = true;
  }

  public stop(): void {
    this.running = false;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public reset(): void {
    this.elapsed = 0;
    this.fired.clear();
    this.running = false;
  }

  /**
   * Advances simulation time by dt (clamped for stability, optional slow-mo scale).
   * Returns true if playback just completed this tick.
   */
  public step(dt: number, timeScale = 1): boolean {
    if (!this.running) return false;
    const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.05) : 0;
    this.elapsed = Math.min(this.duration, this.elapsed + safeDt * Math.max(0.05, timeScale));

    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i];
      if (!this.fired.has(ev.id) && this.elapsed >= ev.time) {
        this.fired.add(ev.id);
        try {
          ev.handler();
        } catch (err) {
          console.warn(`[THE LAST ASTRA] Cinematic event "${ev.id}" error:`, err);
        }
      }
    }

    if (this.elapsed >= this.duration) {
      this.running = false;
      return true;
    }
    return false;
  }
}

export function range01(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return Math.max(0, Math.min(1, (t - start) / (end - start)));
}

export function easeInOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

export function easeInCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t;
}
