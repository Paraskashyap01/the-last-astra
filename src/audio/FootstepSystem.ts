import { soundEngine } from './SoundEngine';
import { SurfaceType } from '../stores/playerStore';

/**
 * Multi-surface procedural Web Audio footstep synthesizer supporting
 * stone, gravel, soil, grass, and water (with wet_stone alias).
 * Uses randomized pitch/filter/level variations per step and honors SoundEngine mute/volume.
 */
class FootstepSystem {
  private noiseBuf: AudioBuffer | null = null;
  private lastSampleTime = 0;

  private ensureNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) {
      return this.noiseBuf;
    }
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
    return buf;
  }

  public playStep(surface: SurfaceType, intensity = 0.65, crouching = false): void {
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    if (now - this.lastSampleTime < 0.085) return;
    this.lastSampleTime = now;

    const kind = surface === 'wet_stone' ? 'water' : surface;
    const vol = Math.max(0.05, Math.min(1.15, intensity)) * (crouching ? 0.36 : 0.72);
    const jitter = 0.86 + Math.random() * 0.28;
    const variation = Math.floor(Math.random() * 3); // 3 subtle timbre variations

    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoise(ctx);
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (kind === 'stone') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((580 + variation * 120) * jitter, now);
      filter.Q.value = 1.45;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11 * vol, now + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      const heel = ctx.createOscillator();
      const hGain = ctx.createGain();
      heel.type = 'triangle';
      heel.frequency.setValueAtTime((132 + variation * 16) * jitter, now);
      heel.frequency.exponentialRampToValueAtTime(64, now + 0.055);
      hGain.gain.setValueAtTime(0.0001, now);
      hGain.gain.linearRampToValueAtTime(0.125 * vol, now + 0.005);
      hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);
      heel.connect(hGain).connect(out);
      heel.start(now);
      heel.stop(now + 0.07);
    } else if (kind === 'water') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((1350 + variation * 240) * jitter, now);
      filter.Q.value = 0.85;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.13 * vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.165);

      const slosh = ctx.createOscillator();
      const sGain = ctx.createGain();
      slosh.type = 'sine';
      slosh.frequency.setValueAtTime(175 * jitter, now);
      slosh.frequency.exponentialRampToValueAtTime(82, now + 0.06);
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.linearRampToValueAtTime(0.085 * vol, now + 0.006);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      slosh.connect(sGain).connect(out);
      slosh.start(now);
      slosh.stop(now + 0.08);
    } else if (kind === 'grass') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime((980 + variation * 180) * jitter, now);
      filter.Q.value = 0.6;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.078 * vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    } else if (kind === 'soil') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((420 + variation * 70) * jitter, now);
      filter.Q.value = 0.9;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.1 * vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    } else {
      // Gravel crunch
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((1850 + variation * 290) * jitter, now);
      filter.Q.value = 1.2;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.095 * vol, now + 0.011);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);
    }

    src.connect(filter).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 0.18);
  }
}

export const footstepSystem = new FootstepSystem();
