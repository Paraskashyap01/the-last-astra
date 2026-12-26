import { useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ACQUISITION_FACE_YAW,
  ACQUISITION_STAND_POS,
  ACQUISITION_STEP_POS,
  ACQUISITION_SUBTITLES,
  ACQUISITION_TOTAL_DURATION,
  HOLD_SKIP_DURATION,
} from '../config/AcquisitionTimeline';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { useGameStore } from '../stores/gameStore';
import { soundEngine } from '../audio/SoundEngine';
import { weaponManager } from '../weapons/WeaponManager';
import { resolveSocketWorldTransform } from '../weapons/WeaponAttachment';
import { PlayerVisualHandle } from '../player/Player';
import { CAMERA_SETTINGS } from '../camera/CameraSettings';
import { CinematicTimeline, easeInOutCubic, easeOutCubic, range01 } from './CinematicTimeline';
import { cinematicDirector } from './CinematicDirector';
import { evaluateAcquisitionCamera } from './CinematicCamera';

interface WeaponAcquisitionProps {
  bowRef: React.MutableRefObject<THREE.Group | null>;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  playerYawRef: React.MutableRefObject<number>;
  getPlayerVisual: () => PlayerVisualHandle | null;
  awakeningRef: React.MutableRefObject<AwakeningState>;
  connectionRef: React.MutableRefObject<{
    active: boolean;
    intensity: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
  }>;
  shockwaveRef: React.MutableRefObject<{
    active: boolean;
    progress: number;
    origin: THREE.Vector3;
    reducedFlash: boolean;
  }>;
  cameraShakeIntensity: number;
  reducedFlash: boolean;
  subtitleLanguage: 'english' | 'hindi' | 'off';
  onRequestSyncBody: (pos: THREE.Vector3, yaw: number) => void;
}

const _bowStartPos = new THREE.Vector3(
  SCENE_LAYOUT.pedestalPos[0],
  SCENE_LAYOUT.bowBaseY,
  SCENE_LAYOUT.pedestalPos[2],
);
const _bowMidPos = new THREE.Vector3();
const _bowEndPos = new THREE.Vector3();
const _bowEndQuat = new THREE.Quaternion();
const _bowStartQuat = new THREE.Quaternion();
const _flightCurve = new THREE.CatmullRomCurve3([_bowStartPos.clone(), _bowMidPos.clone(), _bowEndPos.clone()]);
const _tmpRightHand = new THREE.Vector3();
const _tmpLeftHand = new THREE.Vector3();
const _tmpBowPos = new THREE.Vector3();
const _tmpPedestal = new THREE.Vector3(...SCENE_LAYOUT.pedestalPos);
const _tmpReturnCamPos = new THREE.Vector3();
const _tmpReturnCamLook = new THREE.Vector3();
const _tmpScaleOut = { value: 0.78 };
const _bowEulerStart = new THREE.Euler(0, 0.42, 0.09);

/**
 * Complete 30-second real-time 3D DIVYADHANU acquisition cinematic orchestrator.
 * - Deterministic elapsed timeline (no disconnected setTimeout chains!)
 * - Drives camera, Veer skeletal poses/steps/fingers, glowing skinned forearm markings,
 *   temple reactions (torches, bells, mandala, debris), curved bow flight with brief slow-mo,
 *   shockwave, bilingual subtitles + optional local dialogue MP3s, and synchronized Web Audio.
 * - Hold ESC for 1.5s to skip cleanly using the EXACT same finalizeAcquisition() path.
 */
export function WeaponAcquisition({
  bowRef,
  playerPosRef,
  playerYawRef,
  getPlayerVisual,
  awakeningRef,
  connectionRef,
  shockwaveRef,
  cameraShakeIntensity,
  reducedFlash,
  subtitleLanguage,
  onRequestSyncBody,
}: WeaponAcquisitionProps) {
  const { camera } = useThree();
  const timelineRef = useRef<CinematicTimeline | null>(null);
  const activeRef = useRef(false);
  const finalizedRef = useRef(false);
  const escHeldRef = useRef(false);
  const escHoldTimerRef = useRef(0);
  const startPosRef = useRef(new THREE.Vector3(...ACQUISITION_STAND_POS));
  const startYawRef = useRef(ACQUISITION_FACE_YAW);
  const bowAttachedRef = useRef(false);

  const finalize = useCallback(() => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    activeRef.current = false;
    escHeldRef.current = false;
    escHoldTimerRef.current = 0;

    timelineRef.current?.stop();
    cinematicDirector.clear();
    soundEngine.cancelAcquisitionAudio();

    // Clear temporary VFX & apply permanent post-acquisition environment state
    connectionRef.current.active = false;
    connectionRef.current.intensity = 0;
    shockwaveRef.current.active = false;
    shockwaveRef.current.progress = 0;

    const aw = awakeningRef.current;
    aw.active = false;
    aw.ambientDim = 0;
    aw.torchExtinguish = 0;
    aw.torchResponse = 0;
    aw.bellSwing = 0;
    aw.stoneVibrate = 0;
    aw.debrisLift = 0;
    aw.energyToVeer = 0;
    aw.flashPulse = 0;
    aw.bowDetached = true;
    aw.mandalaGlow = 0.22;
    aw.pedestalProgress = 0.12;
    aw.markingsGlow = 0.28;
    aw.sealedGateGlow = 1.0;
    aw.postWindBoost = 1.0;

    // Position Veer cleanly at the altar mark facing North
    const finalPos: [number, number, number] = [
      ACQUISITION_STEP_POS[0],
      ACQUISITION_STEP_POS[1],
      ACQUISITION_STEP_POS[2],
    ];
    playerPosRef.current.set(...finalPos);
    playerYawRef.current = ACQUISITION_FACE_YAW;
    onRequestSyncBody(playerPosRef.current, ACQUISITION_FACE_YAW);

    // Clear cinematic skeletal overrides & settle markings to subtle permanent DORMANT glow
    const visual = getPlayerVisual();
    visual?.setCinematicPose(null);
    visual?.setMarkingsState('DORMANT');

    // Attach authoritative single bow instance to LEFT_HAND
    weaponManager.setAcquiredSocket('LEFT_HAND');
    const bow = bowRef.current;
    const sockets = visual?.getSockets();
    if (bow && sockets) {
      resolveSocketWorldTransform(sockets, 'LEFT_HAND', _bowEndPos, _bowEndQuat, _tmpScaleOut);
      bow.position.copy(_bowEndPos);
      bow.quaternion.copy(_bowEndQuat);
      bow.scale.setScalar(_tmpScaleOut.value);
    }

    // Single idempotent store + checkpoint finalization
    useGameStore.getState().finalizeAcquisition(finalPos, ACQUISITION_FACE_YAW);
  }, [
    awakeningRef,
    bowRef,
    connectionRef,
    getPlayerVisual,
    onRequestSyncBody,
    playerPosRef,
    playerYawRef,
    shockwaveRef,
  ]);

  // Listen for Hold ESC skip strictly while WEAPON_ACQUISITION_CINEMATIC is active
  // (Pointer-lock loss NEVER skips the cinematic!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && useGameStore.getState().gameState === 'WEAPON_ACQUISITION_CINEMATIC') {
        e.preventDefault();
        escHeldRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        escHeldRef.current = false;
        escHoldTimerRef.current = 0;
        useGameStore.getState().setSkipHoldProgress(0);
      }
    };
    const onBlur = () => {
      escHeldRef.current = false;
      escHoldTimerRef.current = 0;
      useGameStore.getState().setSkipHoldProgress(0);
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Watch store transitions into WEAPON_ACQUISITION_CINEMATIC
  useEffect(() => {
    return useGameStore.subscribe((state, prev) => {
      if (
        state.gameState === 'WEAPON_ACQUISITION_CINEMATIC' &&
        prev.gameState !== 'WEAPON_ACQUISITION_CINEMATIC'
      ) {
        finalizedRef.current = false;
        activeRef.current = true;
        bowAttachedRef.current = false;
        escHeldRef.current = false;
        escHoldTimerRef.current = 0;
        startPosRef.current.copy(playerPosRef.current);
        startYawRef.current = playerYawRef.current;

        weaponManager.state.inFlight = false;
        weaponManager.state.socket = 'PEDESTAL';

        const gs = useGameStore.getState();
        const timeline = new CinematicTimeline(ACQUISITION_TOTAL_DURATION, [
          {
            id: 'start_audio',
            time: 0.05,
            handler: () => soundEngine.playAcquisitionCue('call'),
          },
          {
            id: 'markings_audio',
            time: 6.0,
            handler: () => soundEngine.playAcquisitionCue('markings'),
          },
          {
            id: 'sub_1',
            time: ACQUISITION_SUBTITLES[0].start,
            handler: () => {
              gs.setActiveSubtitle({
                speaker: ACQUISITION_SUBTITLES[0].speaker,
                hindi: ACQUISITION_SUBTITLES[0].hindi,
                english: ACQUISITION_SUBTITLES[0].english,
              });
              soundEngine.tryPlayDialogue(ACQUISITION_SUBTITLES[0].audioPath);
            },
          },
          {
            id: 'temple_awakens',
            time: 9.0,
            handler: () => soundEngine.playAcquisitionCue('temple_awaken'),
          },
          {
            id: 'sub_1_end',
            time: ACQUISITION_SUBTITLES[0].end,
            handler: () => {
              useGameStore.getState().setActiveSubtitle(null);
            },
          },
          {
            id: 'connection_audio',
            time: 12.0,
            handler: () => soundEngine.playAcquisitionCue('connection'),
          },
          {
            id: 'sub_2',
            time: ACQUISITION_SUBTITLES[1].start,
            handler: () => {
              useGameStore.getState().setActiveSubtitle({
                speaker: ACQUISITION_SUBTITLES[1].speaker,
                hindi: ACQUISITION_SUBTITLES[1].hindi,
                english: ACQUISITION_SUBTITLES[1].english,
              });
              soundEngine.tryPlayDialogue(ACQUISITION_SUBTITLES[1].audioPath);
            },
          },
          {
            id: 'sub_2_end',
            time: ACQUISITION_SUBTITLES[1].end,
            handler: () => {
              useGameStore.getState().setActiveSubtitle(null);
            },
          },
          {
            id: 'weapon_flight_start',
            time: 16.0,
            handler: () => {
              weaponManager.state.inFlight = true;
              soundEngine.playAcquisitionCue('weapon_fly');
            },
          },
          {
            id: 'shockwave_contact',
            time: 19.0,
            handler: () => {
              soundEngine.playAcquisitionCue('shockwave');
            },
          },
          {
            id: 'sub_3',
            time: ACQUISITION_SUBTITLES[2].start,
            handler: () => {
              useGameStore.getState().setActiveSubtitle({
                speaker: ACQUISITION_SUBTITLES[2].speaker,
                hindi: ACQUISITION_SUBTITLES[2].hindi,
                english: ACQUISITION_SUBTITLES[2].english,
              });
              soundEngine.tryPlayDialogue(ACQUISITION_SUBTITLES[2].audioPath);
            },
          },
          {
            id: 'banner_show',
            time: 26.2,
            handler: () => {
              useGameStore.getState().setActiveSubtitle(null);
              useGameStore.getState().setLetterboxActive(false);
              useGameStore.getState().setWeaponAcquiredBanner(true);
              soundEngine.playAcquisitionCue('acquired_banner');
            },
          },
        ]);

        timeline.start();
        timelineRef.current = timeline;
        cinematicDirector.begin('weapon_acquisition', ACQUISITION_TOTAL_DURATION, finalize);
      } else if (
        prev.gameState === 'WEAPON_ACQUISITION_CINEMATIC' &&
        state.gameState !== 'WEAPON_ACQUISITION_CINEMATIC' &&
        activeRef.current
      ) {
        activeRef.current = false;
        cinematicDirector.clear();
      }
    });
  }, [finalize, playerPosRef, playerYawRef]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const gs = useGameStore.getState();

    // Update Weapon Acquired notification fade-out nicely after cinematic ends
    if (!activeRef.current || gs.gameState !== 'WEAPON_ACQUISITION_CINEMATIC') {
      return;
    }

    // Hold ESC 1.5s to skip cleanly
    if (escHeldRef.current) {
      escHoldTimerRef.current += dt;
      const skipP = Math.min(1, escHoldTimerRef.current / HOLD_SKIP_DURATION);
      gs.setSkipHoldProgress(skipP);
      if (skipP >= 1) {
        finalize();
        return;
      }
    }

    const tl = timelineRef.current;
    if (!tl) return;

    // Brief cinematic slow-motion right as DIVYADHANU reaches Veer's left hand (18.45s - 18.95s)
    const timeScale = tl.elapsed >= 18.45 && tl.elapsed <= 18.95 ? 0.58 : 1.0;
    const done = tl.step(dt, timeScale);
    const t = tl.elapsed;
    cinematicDirector.updateElapsed(t);

    const visual = getPlayerVisual();
    const bow = bowRef.current;
    const aw = awakeningRef.current;
    aw.active = true;

    // -----------------------------------------------------------------
    // VEER POSITION & FACING (collision-safe align + two slow steps)
    // -----------------------------------------------------------------
    const alignU = easeInOutCubic(range01(t, 0.0, 1.0));
    const stepU = easeInOutCubic(range01(t, 1.0, 2.85));

    const midX = THREE.MathUtils.lerp(startPosRef.current.x, ACQUISITION_STAND_POS[0], alignU);
    const midZ = THREE.MathUtils.lerp(startPosRef.current.z, ACQUISITION_STAND_POS[2], alignU);
    playerPosRef.current.set(
      THREE.MathUtils.lerp(midX, ACQUISITION_STEP_POS[0], stepU),
      0.06,
      THREE.MathUtils.lerp(midZ, ACQUISITION_STEP_POS[2], stepU),
    );
    playerYawRef.current = ACQUISITION_FACE_YAW;
    onRequestSyncBody(playerPosRef.current, ACQUISITION_FACE_YAW);

    // -----------------------------------------------------------------
    // VEER SKELETAL POSE TRACK (Shots 2–8)
    // -----------------------------------------------------------------
    const headLookUp =
      range01(t, 2.8, 4.4) * (1 - range01(t, 22.0, 25.0) * 0.65);
    const rightArmRaise =
      easeInOutCubic(range01(t, 3.3, 5.6)) * (1 - easeInOutCubic(range01(t, 16.5, 18.2)));
    const rightHandOpen =
      easeInOutCubic(range01(t, 4.0, 6.2)) * (1 - easeInOutCubic(range01(t, 16.5, 18.2)));
    const leftArmRaise =
      easeInOutCubic(range01(t, 15.8, 17.6)) * (1 - easeInOutCubic(range01(t, 19.6, 22.0)));
    const leftGripClose = easeOutCubic(range01(t, 18.4, 19.1));
    const isStepping = t >= 0.8 && t <= 2.85;

    if (visual) {
      visual.setCinematicPose({
        headPitch: -0.22 * headLookUp,
        headYaw: Math.sin(t * 0.4) * 0.04,
        rightArmRaise,
        rightHandOpen,
        leftArmRaise,
        leftGripClose,
        walkingStep: isStepping,
        heroStance: easeInOutCubic(range01(t, 21.8, 24.2)),
      });

      // Forearm sacred geometry markings progression (Shot 3 -> Shot 8 settle to DORMANT)
      const markProg = easeOutCubic(range01(t, 6.1, 8.85));
      const markBoost =
        t < 6.0
          ? 0
          : t < 19.0
            ? 0.65 + easeInOutCubic(range01(t, 6.2, 16.0)) * 0.85
            : THREE.MathUtils.lerp(1.5, 0.28, easeInOutCubic(range01(t, 19.5, 25.0)));
      visual.setMarkingsProgress(markProg);
      visual.setMarkingsIntensity(markBoost);
      aw.markingsGlow = markBoost;

      // Read live hand bone world positions for camera & energy filaments
      const sockets = visual.getSockets();
      if (sockets?.bones.RIGHT_HAND) {
        sockets.bones.RIGHT_HAND.getWorldPosition(_tmpRightHand);
      } else {
        _tmpRightHand.set(playerPosRef.current.x + 0.35, playerPosRef.current.y + 1.32, playerPosRef.current.z - 0.5);
      }
      if (sockets?.bones.LEFT_HAND) {
        sockets.bones.LEFT_HAND.getWorldPosition(_tmpLeftHand);
      } else {
        _tmpLeftHand.set(playerPosRef.current.x - 0.35, playerPosRef.current.y + 1.25, playerPosRef.current.z - 0.35);
      }
    }

    // -----------------------------------------------------------------
    // TEMPLE ENVIRONMENT & LIGHTING REACTIONS (Shots 1–8)
    // -----------------------------------------------------------------
    aw.crystalGlow =
      t < 19.0
        ? Math.min(1, 0.32 + easeInOutCubic(range01(t, 0, 16.0)) * 0.68)
        : THREE.MathUtils.lerp(1.0, 0.26, easeInOutCubic(range01(t, 19.6, 25.0)));
    aw.particleInwardPull = easeInOutCubic(range01(t, 0.5, 16.0)) * (1 - range01(t, 19.0, 21.0));
    aw.limbEnergy = aw.crystalGlow;
    aw.stringIntensity = aw.crystalGlow;

    // Shot 4: Sequential torches extinguish, ambient darkens, stones vibrate, bells swing, mandala glows
    const extIn = easeInOutCubic(range01(t, 9.0, 11.4));
    const extOut = easeOutCubic(range01(t, 19.2, 21.2));
    aw.torchExtinguish = Math.max(0, extIn * (1 - extOut));
    aw.ambientDim =
      t < 19.0
        ? easeInOutCubic(range01(t, 9.0, 12.2)) * 0.85
        : THREE.MathUtils.lerp(0.85, 0, easeInOutCubic(range01(t, 19.4, 23.0)));
    aw.bellSwing =
      t < 19.0
        ? easeInOutCubic(range01(t, 9.1, 13.5))
        : THREE.MathUtils.lerp(1.0, 0.12, easeOutCubic(range01(t, 19.5, 25.0)));
    aw.stoneVibrate =
      t >= 9.0 && t < 19.0 ? 0.55 + Math.sin(t * 2.5) * 0.2 : 0;
    aw.debrisLift =
      t < 19.0
        ? easeInOutCubic(range01(t, 10.2, 17.5))
        : Math.max(0, 1 - easeInOutCubic(range01(t, 19.05, 20.6)));
    aw.mandalaGlow =
      t < 19.0
        ? 0.25 + easeInOutCubic(range01(t, 9.0, 14.0)) * 0.75
        : THREE.MathUtils.lerp(1.0, 0.22, easeInOutCubic(range01(t, 19.8, 25.0)));
    aw.pedestalProgress =
      t < 16.0
        ? easeInOutCubic(range01(t, 12.0, 15.6))
        : THREE.MathUtils.lerp(1.0, 0.12, easeInOutCubic(range01(t, 19.5, 24.0)));
    aw.sealedGateGlow = easeInOutCubic(range01(t, 19.2, 23.0));
    aw.postWindBoost = easeInOutCubic(range01(t, 19.0, 22.0));

    // Brief controlled flash pulse at shockwave peak (respects reducedFlash)
    const flashRaw = t >= 18.95 && t <= 19.55 ? Math.sin(range01(t, 18.95, 19.55) * Math.PI) : 0;
    aw.flashPulse = reducedFlash ? flashRaw * 0.18 : flashRaw * 0.55;

    // -----------------------------------------------------------------
    // SHOT 5 — ENERGY CONNECTION FILAMENTS (Crystal -> Right Hand)
    // -----------------------------------------------------------------
    const connActive = t >= 12.0 && t <= 18.4;
    connectionRef.current.active = connActive;
    if (connActive && bow) {
      connectionRef.current.startPos.copy(bow.position);
      connectionRef.current.endPos.copy(_tmpRightHand);
      const fadeIn = easeInOutCubic(range01(t, 12.0, 13.4));
      const fadeOut = 1 - easeInOutCubic(range01(t, 17.6, 18.4));
      connectionRef.current.intensity = fadeIn * fadeOut;
    } else {
      connectionRef.current.intensity = 0;
    }

    // -----------------------------------------------------------------
    // SHOT 6 — WEAPON FLIGHT & ATTACHMENT TO LEFT HAND
    // -----------------------------------------------------------------
    const sockets = visual?.getSockets() ?? null;
    if (bow) {
      if (t < 16.0) {
        // Turn bow smoothly toward Veer during Shot 5
        const turnU = easeInOutCubic(range01(t, 12.0, 16.0));
        bow.position.set(
          SCENE_LAYOUT.pedestalPos[0],
          SCENE_LAYOUT.bowBaseY + Math.sin(t * 1.1) * 0.03 + turnU * 0.24,
          SCENE_LAYOUT.pedestalPos[2],
        );
        bow.rotation.set(0, THREE.MathUtils.lerp(0.42, 0.0, turnU), THREE.MathUtils.lerp(0.09, 0.02, turnU));
        bow.scale.setScalar(1.0);
        _bowStartPos.copy(bow.position);
        _bowStartQuat.setFromEuler(_bowEulerStart);
      } else if (t < 19.0 && !bowAttachedRef.current) {
        const flightU = easeInOutCubic(range01(t, 16.0, 18.92));
        if (sockets) {
          resolveSocketWorldTransform(sockets, 'LEFT_HAND', _bowEndPos, _bowEndQuat, _tmpScaleOut);
        } else {
          _bowEndPos.copy(_tmpLeftHand);
          _bowEndQuat.identity();
        }
        _bowMidPos.set(
          (_bowStartPos.x + _bowEndPos.x) * 0.5 - 0.35,
          Math.max(_bowStartPos.y, _bowEndPos.y) + 0.52,
          (_bowStartPos.z + _bowEndPos.z) * 0.5,
        );
        _flightCurve.points[0].copy(_bowStartPos);
        _flightCurve.points[1].copy(_bowMidPos);
        _flightCurve.points[2].copy(_bowEndPos);
        _flightCurve.getPoint(flightU, bow.position);
        bow.quaternion.slerpQuaternions(_bowStartQuat, _bowEndQuat, flightU);
        bow.scale.setScalar(THREE.MathUtils.lerp(1.0, _tmpScaleOut.value, flightU));

        if (flightU >= 0.995) {
          bowAttachedRef.current = true;
          aw.bowDetached = true;
          weaponManager.setAcquiredSocket('LEFT_HAND');
        }
      } else {
        // Locked solidly onto LEFT_HAND socket
        if (!bowAttachedRef.current) {
          bowAttachedRef.current = true;
          aw.bowDetached = true;
          weaponManager.setAcquiredSocket('LEFT_HAND');
        }
        if (sockets) {
          resolveSocketWorldTransform(sockets, 'LEFT_HAND', _bowEndPos, _bowEndQuat, _tmpScaleOut);
          bow.position.copy(_bowEndPos);
          bow.quaternion.copy(_bowEndQuat);
          bow.scale.setScalar(_tmpScaleOut.value);
        }
      }
      _tmpBowPos.copy(bow.position);
    }

    // -----------------------------------------------------------------
    // SHOT 7 — GOLDEN SHOCKWAVE
    // -----------------------------------------------------------------
    if (t >= 19.0 && t <= 22.0) {
      shockwaveRef.current.active = true;
      shockwaveRef.current.progress = range01(t, 19.0, 21.8);
      shockwaveRef.current.origin.copy(playerPosRef.current);
      shockwaveRef.current.reducedFlash = reducedFlash;
    } else {
      shockwaveRef.current.active = false;
      shockwaveRef.current.progress = 0;
    }

    // -----------------------------------------------------------------
    // CINEMATIC CAMERA (Shots 1–9)
    // -----------------------------------------------------------------
    const pCam = camera as THREE.PerspectiveCamera;
    if (pCam.isPerspectiveCamera) {
      const shakeAmp =
        t >= 9.0 && t < 12.0
          ? 0.25
          : t >= 19.0 && t <= 21.0
            ? Math.sin(range01(t, 19.0, 21.0) * Math.PI) * 1.0
            : 0;

      // Exact third-person gameplay handoff framing at end of Shot 9
      _tmpReturnCamLook.set(
        playerPosRef.current.x + CAMERA_SETTINGS.shoulderOffset,
        playerPosRef.current.y + CAMERA_SETTINGS.targetHeightStand,
        playerPosRef.current.z,
      );
      _tmpReturnCamPos.set(
        _tmpReturnCamLook.x,
        _tmpReturnCamLook.y + Math.sin(0.16) * CAMERA_SETTINGS.defaultDistance,
        _tmpReturnCamLook.z + Math.cos(0.16) * CAMERA_SETTINGS.defaultDistance,
      );

      evaluateAcquisitionCamera({
        t,
        dt,
        camera: pCam,
        veerPos: playerPosRef.current,
        bowPos: _tmpBowPos,
        rightHandPos: _tmpRightHand,
        leftHandPos: _tmpLeftHand,
        pedestalPos: _tmpPedestal,
        shakeAmp,
        cameraShakeSetting: cameraShakeIntensity,
        returnCamPos: _tmpReturnCamPos,
        returnCamLook: _tmpReturnCamLook,
      });
    }

    // Guard unused prop lint cleanly while allowing live language toggle during playback
    void subtitleLanguage;

    if (done) {
      finalize();
    }
  });

  return null;
}
