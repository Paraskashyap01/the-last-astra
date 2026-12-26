import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  AWAKENING_TIMELINE,
  AwakeningState,
  resetAwakeningState,
} from '../config/astraConfig';
import { soundEngine } from '../audio/SoundEngine';

interface WeaponAwakeningProps {
  isTransitioning: boolean;
  /** True once Chapter I overlay is shown (holds awakened peak pose cleanly) */
  isChapterIntro: boolean;
  awakeningRef: React.MutableRefObject<AwakeningState>;
  onComplete: () => void;
}

const smooth = (x: number, e0: number, e1: number) => THREE.MathUtils.smoothstep(x, e0, e1);

/**
 * Pure R3F frame-rate-independent controller for the 8-second Weapon Awakening cinematic.
 * Zero React re-renders per frame; mutates the shared `awakeningRef` and fires
 * synchronized Web Audio cues cleanly with full cancellation on Escape or Return to Menu.
 */
export function WeaponAwakening({
  isTransitioning,
  isChapterIntro,
  awakeningRef,
  onComplete,
}: WeaponAwakeningProps) {
  const completedRef = useRef(false);
  const soundStartedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!isTransitioning && !isChapterIntro) {
      resetAwakeningState(awakeningRef.current);
      completedRef.current = false;
      if (soundStartedRef.current) {
        soundEngine.cancelAwakeningSequence();
        soundStartedRef.current = false;
      }
    } else if (isTransitioning && !soundStartedRef.current) {
      completedRef.current = false;
      soundStartedRef.current = true;
      awakeningRef.current.active = true;
      awakeningRef.current.elapsed = 0;
      soundEngine.startAwakeningSequence();
    } else if (isChapterIntro && soundStartedRef.current) {
      // Skipped via Escape or completed cleanly
      soundEngine.setBowSurge(0.35);
      soundStartedRef.current = false;
    }
  }, [isTransitioning, isChapterIntro, awakeningRef]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const st = awakeningRef.current;

    if (isChapterIntro) {
      // Hold calm awakened golden state behind the Chapter I screen
      st.active = false;
      st.ambientDim = 0.65;
      st.crystalGlow = 0.85;
      st.mandalaGlow = 0.9;
      st.pedestalProgress = 1.0;
      st.bowRise = 1.0;
      st.limbEnergy = 0.92;
      st.stringIntensity = 0.95;
      st.debrisLift = 0.72;
      st.floorPulse = 0;
      st.shockwave = 0;
      st.cameraShake = 0;
      st.cameraProgress = 1.0;
      st.particleInwardPull = 0.55;
      st.torchResponse = 0.45;
      return;
    }

    if (!isTransitioning) return;

    st.active = true;
    st.elapsed = Math.min(AWAKENING_TIMELINE.totalDuration + 0.5, st.elapsed + dt);
    const t = st.elapsed;

    // 0-2s: ambient dims, particles pull inward, crystal starts glowing, camera begins move
    st.ambientDim = smooth(t, 0.0, 2.2) * 0.72;
    st.particleInwardPull = smooth(t, 0.2, 2.4);
    st.crystalGlow = smooth(t, 0.3, 4.4) * 0.9 + smooth(t, 5.8, 6.6) * 0.2;

    // 2-4s: mandala flows, pedestal lights sequentially, bow rises 20cm, torches flare
    st.mandalaGlow = smooth(t, 1.8, 4.2);
    st.pedestalProgress = smooth(t, 2.0, 4.2);
    st.bowRise = smooth(t, 2.1, 4.4);
    st.torchResponse = smooth(t, 2.2, 4.0) * (1 - smooth(t, 6.8, 8.0) * 0.5);

    // 4-6s: limb energy & string ignite, debris levitates, floor ring pulses, subtle camera shake
    st.limbEnergy = smooth(t, 3.8, 5.6);
    st.stringIntensity = smooth(t, 4.0, 5.8);
    st.debrisLift = smooth(t, 4.0, 6.2);
    st.floorPulse = THREE.MathUtils.clamp((t - 4.2) / 1.9, 0, 1);

    const shakeIn = smooth(t, 4.1, 4.7);
    const shakeOut = 1 - smooth(t, 5.9, 6.9);
    st.cameraShake = shakeIn * shakeOut * 0.85;

    // 6-8s: golden shockwave spreads across temple & smooth camera approach
    st.shockwave = THREE.MathUtils.clamp((t - 5.95) / 1.85, 0, 1);
    st.cameraProgress = smooth(t, 0.0, 7.6);

    if (t >= AWAKENING_TIMELINE.chapterFadeStart && !completedRef.current) {
      completedRef.current = true;
      onCompleteRef.current();
    }
  });

  return null;
}
