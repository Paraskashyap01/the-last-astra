import * as THREE from 'three';
import { LOCOMOTION_LOOP_CLIPS, LOOPING_CLIPS, PlayerAnimName } from './PlayerAnimations';

export type MovementState =
  | 'IDLE'
  | 'GROUNDED'
  | 'AIRBORNE'
  | 'CROUCHING'
  | 'DODGING'
  | 'VAULTING'
  | 'CLIMBING'
  | 'INTERACTING';

const SECONDARY_IDLES: PlayerAnimName[] = [
  'IdleLookAround',
  'IdleAdjustArmour',
  'IdleLookBow',
  'IdleShiftWeight',
];

export interface BlendTelemetry {
  primaryClip: PlayerAnimName;
  state: MovementState;
  weights: Partial<Record<PlayerAnimName, number>>;
  leftFootContact: number;
  rightFootContact: number;
  locomotionPhase: number;
}

/**
 * AAA-style Animation State Machine with:
 * - Continuous velocity-based blending across Idle / WalkSlow / Walk / Jog / Sprint
 * - Phase synchronization across locomotion loops (prevents leg snapping during speed transitions)
 * - Living Idle scheduler (8–15s inactivity triggers varied secondary idle, instantly interruptible)
 * - Turn-in-place triggers when stationary
 * - Proper transition timings & one-shot playback for jump/land/dodge/vault/climb/interact
 */
export class AnimationStateMachine {
  private mixer: THREE.AnimationMixer;
  private actions: Map<PlayerAnimName, THREE.AnimationAction>;
  private activeOneShot: PlayerAnimName | null = null;
  private oneShotTimer = 0;
  private primaryClip: PlayerAnimName = 'Idle';
  private movementState: MovementState = 'IDLE';

  // Continuous blend weights for smooth velocity transitions
  private weights: Record<string, number> = {
    Idle: 1,
    WalkSlow: 0,
    Walk: 0,
    Jog: 0,
    Sprint: 0,
    CrouchIdle: 0,
    CrouchWalk: 0,
  };

  private locoPhase = 0; // 0..1 synchronized cycle across WalkSlow/Walk/Jog/Sprint
  private idleTimer = 0;
  private nextIdleDelay = 9.5;
  private lastSecondaryIdx = -1;

  public leftFootContact = 1;
  public rightFootContact = 1;

  constructor(mixer: THREE.AnimationMixer, clips: Map<PlayerAnimName, THREE.AnimationClip>) {
    this.mixer = mixer;
    this.actions = new Map();

    clips.forEach((clip, name) => {
      const action = mixer.clipAction(clip);
      if (LOOPING_CLIPS.has(name)) {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
      } else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      action.enabled = true;
      action.setEffectiveWeight(name === 'Idle' ? 1 : 0);
      action.play();
      this.actions.set(name, action);
    });

    this.mixer.update(0);
  }

  public triggerOneShot(name: PlayerAnimName, durationOverride?: number): void {
    const act = this.actions.get(name);
    if (!act) return;
    act.reset();
    act.setEffectiveWeight(1);
    act.setEffectiveTimeScale(1);
    act.play();

    // Fade out competing one-shot smoothly
    if (this.activeOneShot && this.activeOneShot !== name) {
      const prev = this.actions.get(this.activeOneShot);
      prev?.fadeOut(0.12);
    }

    this.activeOneShot = name;
    this.primaryClip = name;
    this.oneShotTimer = durationOverride ?? act.getClip().duration;
    this.idleTimer = 0;
  }

  public cancelOneShot(): void {
    if (this.activeOneShot) {
      const act = this.actions.get(this.activeOneShot);
      act?.fadeOut(0.14);
      this.activeOneShot = null;
      this.oneShotTimer = 0;
    }
  }

  public update(params: {
    dt: number;
    state: MovementState;
    horizSpeed: number;
    vertVel: number;
    isMovingBackward: boolean;
    isCrouching: boolean;
    hasInput: boolean;
  }): BlendTelemetry {
    const { dt, state, horizSpeed, vertVel, isCrouching, hasInput } = params;
    this.movementState = state;

    // Interruption rule: any movement input immediately breaks secondary idle or stop clips
    if (
      hasInput &&
      this.activeOneShot &&
      (SECONDARY_IDLES.includes(this.activeOneShot) ||
        this.activeOneShot === 'StopWalk' ||
        this.activeOneShot === 'StopRun' ||
        this.activeOneShot === 'TurnLeft90' ||
        this.activeOneShot === 'TurnRight90' ||
        this.activeOneShot === 'Turn180')
    ) {
      this.cancelOneShot();
    }

    // Advance one-shot timer
    if (this.activeOneShot) {
      this.oneShotTimer -= dt;
      if (this.oneShotTimer <= 0) {
        const prev = this.actions.get(this.activeOneShot);
        prev?.fadeOut(0.16);
        this.activeOneShot = null;
      }
    }

    // Target continuous locomotion weights from real velocity
    const targets: Record<string, number> = {
      Idle: 0,
      WalkSlow: 0,
      Walk: 0,
      Jog: 0,
      Sprint: 0,
      CrouchIdle: 0,
      CrouchWalk: 0,
    };

    let dominant: PlayerAnimName = 'Idle';
    const oneShotActive = Boolean(this.activeOneShot);

    if (oneShotActive) {
      dominant = this.activeOneShot!;
    } else if (state === 'AIRBORNE') {
      const airClip: PlayerAnimName = vertVel > 0.25 ? 'JumpRise' : 'JumpFall';
      dominant = airClip;
      this.fadeAirClip(airClip, dt);
    } else if (state === 'CROUCHING' || isCrouching) {
      if (horizSpeed > 0.2) {
        targets.CrouchWalk = 1;
        dominant = 'CrouchWalk';
      } else {
        targets.CrouchIdle = 1;
        dominant = 'CrouchIdle';
      }
    } else if (horizSpeed < 0.2) {
      targets.Idle = 1;
      dominant = 'Idle';
      // Living Idle scheduler (8–15s inactivity)
      if (!hasInput && state === 'IDLE') {
        this.idleTimer += dt;
        if (this.idleTimer >= this.nextIdleDelay) {
          this.idleTimer = 0;
          this.nextIdleDelay = 8 + Math.random() * 7;
          let idx = Math.floor(Math.random() * SECONDARY_IDLES.length);
          if (idx === this.lastSecondaryIdx) idx = (idx + 1) % SECONDARY_IDLES.length;
          this.lastSecondaryIdx = idx;
          this.triggerOneShot(SECONDARY_IDLES[idx]);
          dominant = SECONDARY_IDLES[idx];
        }
      } else {
        this.idleTimer = 0;
      }
    } else {
      this.idleTimer = 0;
      // Continuous velocity blend curve: 0 -> Slow(1.4) -> Walk(2.2) -> Jog(3.8) -> Sprint(6.5)
      if (horizSpeed <= 1.4) {
        const t = Math.max(0, Math.min(1, horizSpeed / 1.4));
        targets.Idle = 1 - t;
        targets.WalkSlow = t;
        dominant = t > 0.45 ? 'WalkSlow' : 'Idle';
      } else if (horizSpeed <= 2.2) {
        const t = (horizSpeed - 1.4) / 0.8;
        targets.WalkSlow = 1 - t;
        targets.Walk = t;
        dominant = t > 0.5 ? 'Walk' : 'WalkSlow';
      } else if (horizSpeed <= 3.8) {
        const t = (horizSpeed - 2.2) / 1.6;
        targets.Walk = 1 - t;
        targets.Jog = t;
        dominant = t > 0.5 ? 'Jog' : 'Walk';
      } else {
        const t = Math.min(1, (horizSpeed - 3.8) / 2.7);
        targets.Jog = 1 - t;
        targets.Sprint = t;
        dominant = t > 0.45 ? 'Sprint' : 'Jog';
      }
    }

    // Fade out airborne loops when grounded
    if (state !== 'AIRBORNE') {
      const jr = this.actions.get('JumpRise');
      const jf = this.actions.get('JumpFall');
      if (jr) jr.setEffectiveWeight(Math.max(0, jr.getEffectiveWeight() - dt * 6.5));
      if (jf) jf.setEffectiveWeight(Math.max(0, jf.getEffectiveWeight() - dt * 6.5));
    }

    // Smooth blend rates tuned per state transition
    const blendRates: Record<string, number> = {
      Idle: 1 / 0.18,
      WalkSlow: 1 / 0.18,
      Walk: 1 / 0.2,
      Jog: 1 / 0.22,
      Sprint: 1 / 0.25,
      CrouchIdle: 1 / 0.2,
      CrouchWalk: 1 / 0.2,
    };

    // Synchronize normalized phase across looping gait clips so feet stay aligned
    if (horizSpeed > 0.2 && state !== 'AIRBORNE' && !oneShotActive) {
      const cycleFreq = THREE.MathUtils.clamp(horizSpeed / 2.25, 0.55, 2.05);
      this.locoPhase = (this.locoPhase + dt * cycleFreq) % 1;
    }

    let totalWeight = 0;
    const activeSet = Object.keys(targets);
    for (const key of activeSet) {
      const target = oneShotActive ? 0 : targets[key];
      const rate = blendRates[key] ?? 5;
      const alpha = 1 - Math.exp(-rate * dt * 1.45);
      this.weights[key] = this.weights[key] + (target - this.weights[key]) * alpha;
      if (this.weights[key] < 0.002) this.weights[key] = 0;
      totalWeight += this.weights[key];
    }

    // Apply weights & phase sync to AnimationMixer actions
    for (const key of activeSet) {
      const act = this.actions.get(key as PlayerAnimName);
      if (!act) continue;
      const w = totalWeight > 0.001 && !oneShotActive ? this.weights[key] / totalWeight : this.weights[key];
      act.setEffectiveWeight(Math.max(0, Math.min(1, w)));

      if (LOCOMOTION_LOOP_CLIPS.has(key as PlayerAnimName) && w > 0.01) {
        const dur = act.getClip().duration || 1;
        // Softly keep phase locked across blended gait layers
        act.time = this.locoPhase * dur;
      }
    }

    // Ensure one-shot stays full crisp weight
    if (this.activeOneShot) {
      const shot = this.actions.get(this.activeOneShot);
      if (shot) shot.setEffectiveWeight(1);
    }

    // Derive biomechanical left/right foot-contact weights (drives Foot IK + Foot Locking)
    if (state === 'AIRBORNE' || state === 'DODGING' || state === 'VAULTING' || state === 'CLIMBING') {
      this.leftFootContact = 0;
      this.rightFootContact = 0;
    } else if (horizSpeed < 0.22) {
      this.leftFootContact = 1;
      this.rightFootContact = 1;
    } else {
      const a = this.locoPhase * Math.PI * 2;
      // Planted when sin(a) < 0 (opposite swing)
      this.leftFootContact = THREE.MathUtils.clamp((-Math.sin(a) + 0.25) * 1.25, 0, 1);
      this.rightFootContact = THREE.MathUtils.clamp((Math.sin(a) + 0.25) * 1.25, 0, 1);
    }

    this.primaryClip = dominant;
    this.mixer.update(dt);

    // Compact weights snapshot for debug overlay
    const outWeights: Partial<Record<PlayerAnimName, number>> = {};
    for (const key of activeSet) {
      if (this.weights[key] > 0.02) outWeights[key as PlayerAnimName] = +this.weights[key].toFixed(2);
    }
    if (this.activeOneShot) outWeights[this.activeOneShot] = 1;

    return {
      primaryClip: this.primaryClip,
      state: this.movementState,
      weights: outWeights,
      leftFootContact: +this.leftFootContact.toFixed(2),
      rightFootContact: +this.rightFootContact.toFixed(2),
      locomotionPhase: this.locoPhase,
    };
  }

  private fadeAirClip(active: 'JumpRise' | 'JumpFall', dt: number): void {
    const other: 'JumpRise' | 'JumpFall' = active === 'JumpRise' ? 'JumpFall' : 'JumpRise';
    const actA = this.actions.get(active);
    const actB = this.actions.get(other);
    if (actA) actA.setEffectiveWeight(Math.min(1, actA.getEffectiveWeight() + dt * 9));
    if (actB) actB.setEffectiveWeight(Math.max(0, actB.getEffectiveWeight() - dt * 9));
  }

  public getPrimaryClip(): PlayerAnimName {
    return this.primaryClip;
  }

  public getLocomotionPhase(): number {
    return this.locoPhase;
  }
}
