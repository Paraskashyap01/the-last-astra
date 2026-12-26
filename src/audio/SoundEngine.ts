/**
 * Procedural Web Audio API Environmental Soundscape for THE LAST ASTRA.
 * Generates Himalayan wind, crackling torch fire, distant thunder, low sacred drone,
 * occasional resonant temple bells, divine bow harmonic hum, and crisp UI cues.
 *
 * Respects browser autoplay restrictions by initializing on first user gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bowGain: GainNode | null = null;
  private bowOsc1: OscillatorNode | null = null;
  private initialized = false;
  private volume = 0.72;
  private muted = false;
  private bellTimer: number | null = null;
  private thunderTimer: number | null = null;
  private awakeningTimers: number[] = [];
  private awakeningNodes: AudioNode[] = [];
  private acquisitionNodes: AudioNode[] = [];
  private activeDialogue: HTMLAudioElement | null = null;
  private windGainNode: GainNode | null = null;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.startMountainWind();
      this.startTempleDrone();
      this.startFireCrackle();
      this.startDivineBowHum();
      this.scheduleTempleBell();
      this.scheduleDistantThunder();

      this.initialized = true;
    } catch {
      // Audio unavailable in headless / restricted environments
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  /** Shared output bus so procedural player & footstep audio honors master volume/mute */
  public getAudioBus(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.ctx || !this.masterGain || this.muted) return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Intensify divine bow hum during the NEW GAME camera surge */
  public setBowSurge(surge: number): void {
    if (!this.ctx || !this.bowGain || !this.bowOsc1) return;
    const clamped = Math.max(0, Math.min(1, surge));
    this.bowGain.gain.setTargetAtTime(0.055 + clamped * 0.14, this.ctx.currentTime, 0.25);
    this.bowOsc1.frequency.setTargetAtTime(110 + clamped * 38, this.ctx.currentTime, 0.35);
  }

  /** Modulate mountain wind level softly during cinematic call or post-acquisition strengthening */
  public setWindLevel(level: number): void {
    if (!this.ctx || !this.windGainNode) return;
    const target = Math.max(0.04, Math.min(0.42, level));
    this.windGainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  /** Modulate divine bow proximity humming (0 = far, 1 = right beside altar) */
  public setProximityHum(factor: number): void {
    if (!this.ctx || !this.bowGain || !this.bowOsc1) return;
    const c = Math.max(0, Math.min(1, factor));
    this.bowGain.gain.setTargetAtTime(0.045 + c * 0.11, this.ctx.currentTime, 0.22);
    this.bowOsc1.frequency.setTargetAtTime(110 + c * 22, this.ctx.currentTime, 0.28);
  }

  /**
   * Attempts to play an optional local Hindi guardian voiceover MP3 without throwing
   * or spamming console errors when files are absent.
   */
  public tryPlayDialogue(audioPath: string): void {
    if (this.muted || typeof Audio === 'undefined') return;
    try {
      if (this.activeDialogue) {
        this.activeDialogue.pause();
        this.activeDialogue = null;
      }
      const el = new Audio(audioPath);
      el.volume = Math.max(0, Math.min(1, this.volume));
      el.onerror = () => {
        // Silent graceful fallback to subtitles when local voiceover asset is not installed
      };
      this.activeDialogue = el;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Safe silence on missing asset or autoplay gate
        });
      }
    } catch {
      // Safe fallback
    }
  }

  /** Synchronized procedural Web Audio choreography for the 30-second acquisition cinematic */
  public playAcquisitionCue(
    cue: 'call' | 'markings' | 'temple_awaken' | 'connection' | 'weapon_fly' | 'shockwave' | 'acquired_banner',
  ): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const master = this.masterGain;
    const now = ctx.currentTime;

    switch (cue) {
      case 'call': {
        this.setWindLevel(0.08);
        this.setBowSurge(0.45);
        this.playBellStrike(130.81, 0.16, 4.8);
        break;
      }
      case 'markings': {
        [523.25, 659.25, 987.77].forEach((f, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + i * 0.18);
          osc.frequency.exponentialRampToValueAtTime(f * 1.03, now + 2.4);
          gain.gain.setValueAtTime(0.0001, now + i * 0.18);
          gain.gain.linearRampToValueAtTime(0.055 / (i + 1), now + i * 0.18 + 0.12);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
          osc.connect(gain).connect(master);
          osc.start(now + i * 0.18);
          osc.stop(now + 2.7);
          this.acquisitionNodes.push(osc, gain);
        });
        break;
      }
      case 'temple_awaken': {
        // Deep stone vibration + distant bell sway
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer(3.2);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(75, now);
        lp.frequency.exponentialRampToValueAtTime(145, now + 2.8);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.7);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);
        src.connect(lp).connect(gain).connect(master);
        src.start(now);
        this.acquisitionNodes.push(src, gain);
        this.playBellStrike(164.81, 0.18, 5.4);
        break;
      }
      case 'connection': {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.exponentialRampToValueAtTime(293.66, now + 3.6);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(260, now);
        filter.frequency.exponentialRampToValueAtTime(1600, now + 3.5);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.065, now + 2.8);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);
        osc.connect(filter).connect(gain).connect(master);
        osc.start(now);
        osc.stop(now + 4.0);
        this.acquisitionNodes.push(osc, gain);
        break;
      }
      case 'weapon_fly': {
        this.playBellStrike(293.66, 0.14, 3.6);
        break;
      }
      case 'shockwave': {
        // Metallic weapon grip contact + low-frequency divine shockwave boom + reignition
        const sub = ctx.createOscillator();
        const sGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(104, now);
        sub.frequency.exponentialRampToValueAtTime(32, now + 1.8);
        sGain.gain.setValueAtTime(0.0001, now);
        sGain.gain.linearRampToValueAtTime(0.32, now + 0.035);
        sGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
        sub.connect(sGain).connect(master);
        sub.start(now);
        sub.stop(now + 2.2);
        this.acquisitionNodes.push(sub, sGain);
        this.playBellStrike(146.83, 0.24, 5.8);
        this.setWindLevel(0.28);
        this.setBowSurge(0.18);
        break;
      }
      case 'acquired_banner': {
        [293.66, 440.0, 587.33, 739.99].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.07);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.07);
          gain.gain.linearRampToValueAtTime(0.085 / (idx * 0.55 + 1), now + idx * 0.07 + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4 - idx * 0.25);
          osc.connect(gain).connect(master);
          osc.start(now + idx * 0.07);
          osc.stop(now + 3.6);
          this.acquisitionNodes.push(osc, gain);
        });
        break;
      }
    }
  }

  public cancelAcquisitionAudio(): void {
    if (this.activeDialogue) {
      try {
        this.activeDialogue.pause();
        this.activeDialogue.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeDialogue = null;
    }
    this.acquisitionNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Already stopped
      }
    });
    this.acquisitionNodes = [];
    this.setBowSurge(0);
    this.setWindLevel(0.22);
  }

  public playHover(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playConfirm(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [220, 330, 440];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : 0.055, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45 - idx * 0.22);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 1.6);
    });
  }

  public playNewGameChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playBellStrike(146.83, 0.22, 5.2);
  }

  /**
   * Synchronized 8-second Weapon Awakening audio choreography:
   * - 0.0s: deep magical humming swell + soft bronze resonance
   * - 0.6s: crystal activation harmonic chime
   * - 2.0s: deep stone movement rumble + energy charging riser
   * - 4.1s: taut magical bowstring harmonic vibration
   * - 6.0s: low-frequency golden shockwave + resonant temple bell
   */
  public startAwakeningSequence(): void {
    this.cancelAwakeningSequence();
    this.unlock();
    this.setBowSurge(0.65);
    if (!this.ctx || !this.masterGain || this.muted) return;

    const ctx = this.ctx;
    const master = this.masterGain;

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        if (!this.ctx || !this.masterGain || this.muted) return;
        fn();
      }, ms);
      this.awakeningTimers.push(id);
    };

    // 0.0s: Deep magical humming swell
    {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(65.4, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 5.8);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 1.8);
      gain.gain.linearRampToValueAtTime(0.14, now + 5.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 8.0);
      osc.connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + 8.2);
      this.awakeningNodes.push(osc, gain);
    }

    // 0.6s: Crystal activation chime + soft metallic resonance
    schedule(600, () => {
      const now = ctx.currentTime;
      [587.33, 880.0, 1174.66].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.02, now + 2.4);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055 / (idx + 1), now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6 - idx * 0.4);
        osc.connect(gain).connect(master);
        osc.start(now);
        osc.stop(now + 2.8);
      });
    });

    // 2.0s: Deep stone movement rumble & ascending energy charge
    schedule(2000, () => {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(3.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(82, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 2.6);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);
      src.connect(lp).connect(gain).connect(master);
      src.start(now);

      const riser = ctx.createOscillator();
      const rGain = ctx.createGain();
      const rFilter = ctx.createBiquadFilter();
      riser.type = 'sawtooth';
      riser.frequency.setValueAtTime(110, now);
      riser.frequency.exponentialRampToValueAtTime(329.63, now + 3.7);
      rFilter.type = 'lowpass';
      rFilter.frequency.setValueAtTime(220, now);
      rFilter.frequency.exponentialRampToValueAtTime(1400, now + 3.6);
      rGain.gain.setValueAtTime(0.0001, now);
      rGain.gain.linearRampToValueAtTime(0.065, now + 2.8);
      rGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.85);
      riser.connect(rFilter).connect(rGain).connect(master);
      riser.start(now);
      riser.stop(now + 3.9);
      this.awakeningNodes.push(riser, rGain);
    });

    // 4.1s: Magical bowstring harmonic vibration
    schedule(4100, () => {
      const now = ctx.currentTime;
      [196.0, 293.66, 392.0].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now);
        lfo.frequency.value = 14 + idx * 3;
        lfoG.gain.value = 3.5;
        lfo.connect(lfoG).connect(osc.frequency);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.07 / (idx + 1), now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
        osc.connect(gain).connect(master);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 2.3);
        lfo.stop(now + 2.3);
      });
    });

    // 5.95s: Low-frequency golden shockwave boom + distant temple bell resonance
    schedule(5950, () => {
      const now = ctx.currentTime;
      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(98, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 1.6);
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.linearRampToValueAtTime(0.28, now + 0.04);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
      sub.connect(sGain).connect(master);
      sub.start(now);
      sub.stop(now + 2.0);
      this.playBellStrike(146.83, 0.2, 5.4);
      this.setBowSurge(0.35);
    });
  }

  public cancelAwakeningSequence(): void {
    this.awakeningTimers.forEach((id) => window.clearTimeout(id));
    this.awakeningTimers = [];
    this.awakeningNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Already stopped
      }
    });
    this.awakeningNodes = [];
    this.setBowSurge(0);
  }

  private createNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brown noise blend for organic wind & rumble
      data[i] = (last + 0.04 * white) / 1.04;
      last = data[i];
      data[i] *= 2.8;
    }
    return buffer;
  }

  private startMountainWind(): void {
    if (!this.ctx || !this.masterGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(6);
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 1.6;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 175;
    lfo.connect(lfoGain).connect(filter.frequency);

    const gain = this.ctx.createGain();
    gain.gain.value = 0.22;
    this.windGainNode = gain;

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start();
    lfo.start();
  }

  private startTempleDrone(): void {
    if (!this.ctx || !this.masterGain) return;
    const freqs = [55, 82.41]; // Deep A1 / E2 resonant tanpura-like sanctuary bed
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const filter = this.ctx!.createBiquadFilter();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      filter.type = 'lowpass';
      filter.frequency.value = idx === 0 ? 155 : 210;
      gain.gain.value = idx === 0 ? 0.045 : 0.025;
      osc.connect(filter).connect(gain).connect(this.masterGain!);
      osc.start();
    });
  }

  private startFireCrackle(): void {
    if (!this.ctx || !this.masterGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(4);
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 980;
    hp.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;

    src.connect(hp).connect(gain).connect(this.masterGain);
    src.start();
  }

  private startDivineBowHum(): void {
    if (!this.ctx || !this.masterGain) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.value = 110;
    osc2.type = 'sine';
    osc2.frequency.value = 165.4;

    lfo.frequency.value = 0.45;
    lfoGain.gain.value = 0.018;
    gain.gain.value = 0.055;

    lfo.connect(lfoGain).connect(gain.gain);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start();
    osc2.start();
    lfo.start();

    this.bowOsc1 = osc1;
    this.bowGain = gain;
  }

  private playBellStrike(baseFreq = 196, volume = 0.14, decay = 4.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Inharmonic temple bell partials
    const partials = [1, 2.02, 2.76, 4.1];
    partials.forEach((ratio, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume / (i + 1.2), now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay / (i * 0.6 + 1));
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + decay + 0.2);
    });
  }

  private scheduleTempleBell(): void {
    const delay = 14000 + Math.random() * 14000;
    this.bellTimer = window.setTimeout(() => {
      this.playBellStrike(174.6 + Math.random() * 26, 0.11, 5.2);
      this.scheduleTempleBell();
    }, delay);
  }

  private scheduleDistantThunder(): void {
    const delay = 19000 + Math.random() * 18000;
    this.thunderTimer = window.setTimeout(() => {
      if (this.ctx && this.masterGain && !this.muted) {
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer(4.5);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 110;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.9);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        src.connect(lp).connect(gain).connect(this.masterGain);
        src.start(now);
      }
      this.scheduleDistantThunder();
    }, delay);
  }

  public dispose(): void {
    this.cancelAwakeningSequence();
    this.cancelAcquisitionAudio();
    if (this.bellTimer !== null) window.clearTimeout(this.bellTimer);
    if (this.thunderTimer !== null) window.clearTimeout(this.thunderTimer);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}

export const soundEngine = new SoundEngine();
