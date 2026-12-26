import { soundEngine } from './SoundEngine';
import { SurfaceType } from '../stores/playerStore';
import { footstepSystem } from './FootstepSystem';

/**
 * Procedural player Foley & movement audio:
 * cloth/armor subtle movement, jump takeoff, impact landing, dodge roll, sprint breath, bow examine chime.
 */
class PlayerAudio {
  private noiseBuf: AudioBuffer | null = null;

  private ensureNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) {
      return this.noiseBuf;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      data[i] = (last + 0.12 * w) / 1.12;
      last = data[i];
      data[i] *= 2.0;
    }
    this.noiseBuf = buf;
    return buf;
  }

  public playArmorRustle(intensity = 0.4): void {
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    // Subtle leather/cloth brush
    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600 + Math.random() * 600, now);
    bp.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025 * intensity, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    src.connect(bp).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 0.14);

    // Occasional faint bronze plate clink
    if (Math.random() < 0.35) {
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1820 + Math.random() * 480, now);
      oGain.gain.setValueAtTime(0.0001, now);
      oGain.gain.linearRampToValueAtTime(0.008 * intensity, now + 0.004);
      oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(oGain).connect(out);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  public playJump(): void {
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.16);
    bp.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    src.connect(bp).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 0.24);
    this.playArmorRustle(0.6);
  }

  public playLand(surface: SurfaceType, fallSpeed: number): void {
    const intensity = Math.max(0.35, Math.min(1.0, fallSpeed / 8.5));
    footstepSystem.playStep(surface, intensity * 1.15, false);

    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    sGain.gain.setValueAtTime(0.0001, now);
    sGain.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.006);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    sub.connect(sGain).connect(out);
    sub.start(now);
    sub.stop(now + 0.16);
    this.playArmorRustle(intensity);
  }

  public playDodgeRoll(): void {
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(480, now);
    lp.frequency.exponentialRampToValueAtTime(190, now + 0.42);
    lp.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    src.connect(lp).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 0.5);
    this.playArmorRustle(0.9);
  }

  public playRecoveryBreath(): void {
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.42);
    bp.Q.value = 2.1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    src.connect(bp).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 0.5);
  }

  public playBowExamineChime(): void {
    soundEngine.unlock();
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    [293.66, 440.0, 587.33, 880.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.09 / (idx + 1), now + idx * 0.06 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8 - idx * 0.25);
      osc.connect(gain).connect(out);
      osc.start(now + idx * 0.06);
      osc.stop(now + 3.0);
    });
  }

  public playBowEquipChime(): void {
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.playArmorRustle(0.75);
    [392.0, 587.33].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.04);
      gain.gain.linearRampToValueAtTime(0.055 / (idx + 1), now + idx * 0.04 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      osc.connect(gain).connect(out);
      osc.start(now + idx * 0.04);
      osc.stop(now + 1.0);
    });
  }

  public playBowStowSound(): void {
    const bus = soundEngine.getAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.playArmorRustle(0.85);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.25);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

export const playerAudio = new PlayerAudio();
