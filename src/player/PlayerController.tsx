import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, RapierRigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../stores/gameStore';
import { usePlayerStore } from '../stores/playerStore';
import { footstepSystem } from '../audio/FootstepSystem';
import { playerAudio } from '../audio/PlayerAudio';
import { TEMPLE_SPAWN, getSurfaceAtPosition } from '../levels/SpawnPoints';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { CAMERA_SETTINGS } from '../camera/CameraSettings';
import { ThirdPersonCameraRig } from '../camera/ThirdPersonCamera';
import { playerFoliagePosRef } from '../environments/Vegetation';
import { PlayerInput } from './PlayerInput';
import { PlayerStamina } from './PlayerStamina';
import { angleDiff, computeCameraRelativeWishDir, dampAngle, MOVEMENT_CONFIG } from './PlayerMovement';
import { hasHeadroomToStand, probeGroundDistance } from './PlayerPhysics';
import { MovementState } from './AnimationStateMachine';
import { TraversalDebugState, TraversalSystem } from './TraversalSystem';
import { Player, PlayerVisualHandle } from './Player';
import { PlayerAnimName } from './PlayerAnimations';
import { weaponManager } from '../weapons/WeaponManager';

interface PlayerControllerProps {
  mouseSensitivity: number;
  maxAnisotropy?: number;
  cameraRigRef: React.MutableRefObject<ThirdPersonCameraRig>;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  playerColliderRef: React.MutableRefObject<unknown>;
  isCrouchingRef: React.MutableRefObject<boolean>;
  isSprintingRef: React.MutableRefObject<boolean>;
  traversalDebugRef: React.MutableRefObject<TraversalDebugState>;
  playerYawRef?: React.MutableRefObject<number>;
  interactHeldRef?: React.MutableRefObject<boolean>;
  groundedOutRef?: React.MutableRefObject<boolean>;
  onRegisterSyncBody?: (fn: (pos: THREE.Vector3, yaw: number) => void) => void;
  onPlayerVisualReady: (getter: () => PlayerVisualHandle | null) => void;
  onInteractRequest: () => void;
}

const _wishDir = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const DUST_COUNT = 32;
const RIPPLE_COUNT = 8;

interface DustParticle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  isWet: boolean;
}

interface WaterRipple {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
}

/**
 * Phase 2.1 PlayerController enforcing strict per-frame update order:
 * 1. Input  2. Movement intention & momentum  3. Physics / Traversal arc
 * 4. Transform sync + foliage/ripple/dust VFX  5. AnimationStateMachine
 * 6. AnimationMixer  7. Two-Bone Foot IK & Foot Locking  8. Secondary Cloth
 * (9. Camera update runs immediately after in ThirdPersonCamera)
 */
export function PlayerController({
  mouseSensitivity,
  maxAnisotropy = 8,
  cameraRigRef,
  playerPosRef,
  playerColliderRef,
  isCrouchingRef,
  isSprintingRef,
  traversalDebugRef,
  playerYawRef,
  interactHeldRef,
  groundedOutRef,
  onRegisterSyncBody,
  onPlayerVisualReady,
  onInteractRequest,
}: PlayerControllerProps) {
  const { gl } = useThree();
  const { world, rapier } = useRapier();

  const bodyRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const playerVisualRef = useRef<PlayerVisualHandle>(null);
  const dustMeshRef = useRef<THREE.InstancedMesh>(null);
  const rippleMeshRef = useRef<THREE.InstancedMesh>(null);

  const inputRef = useRef<PlayerInput | null>(null);
  const staminaRef = useRef<PlayerStamina>(new PlayerStamina());
  const traversalRef = useRef<TraversalSystem>(new TraversalSystem());
  const controllerRef = useRef<ReturnType<typeof world.createCharacterController> | null>(null);

  const [crouchCollider, setCrouchCollider] = useState(false);
  const prevCrouchRef = useRef(false);

  // Zero-allocation simulation state refs
  const velRef = useRef(new THREE.Vector3());
  const yawRef = useRef<number>(TEMPLE_SPAWN.playerYaw);
  const groundedRef = useRef(true);
  const wasGroundedRef = useRef(true);
  const coyoteTimerRef = useRef(0);
  const dodgeTimerRef = useRef(0);
  const dodgeCooldownRef = useRef(0);
  const dodgeDirRef = useRef(new THREE.Vector3(0, 0, -1));
  const peakFallSpeedRef = useRef(0);
  const wasMovingFastRef = useRef(false);
  const wasMovingInputRef = useRef(false);
  const stepPhaseAccumRef = useRef(0);
  const prevHalfStepRef = useRef(0);
  const snapshotAccumRef = useRef(0);
  const fpsAccumRef = useRef({ frames: 0, time: 0, fps: 60, frameMs: 16.6 });
  const prevYawRef = useRef<number>(TEMPLE_SPAWN.playerYaw);
  const leanRef = useRef(0);
  const breathTimerRef = useRef(0);
  const wasExhaustedRef = useRef(false);
  const lastCamYawForTurnRef = useRef<number>(TEMPLE_SPAWN.cameraYaw);
  const lastGameStateRef = useRef(useGameStore.getState().gameState);

  // Expose visual getter for DebugVisualizer
  const getVisual = useCallback(() => playerVisualRef.current, []);
  useEffect(() => {
    onPlayerVisualReady(getVisual);
  }, [getVisual, onPlayerVisualReady]);

  // Expose synchronous body warp helper for WeaponAcquisition cinematic
  useEffect(() => {
    if (!onRegisterSyncBody) return;
    onRegisterSyncBody((pos: THREE.Vector3, yaw: number) => {
      playerPosRef.current.copy(pos);
      yawRef.current = yaw;
      if (playerYawRef) playerYawRef.current = yaw;
      velRef.current.set(0, 0, 0);
      if (visualGroupRef.current) {
        visualGroupRef.current.position.copy(pos);
        visualGroupRef.current.rotation.y = yaw;
      }
      const b = bodyRef.current;
      if (b) {
        const capOffset = MOVEMENT_CONFIG.standHalfHeight + MOVEMENT_CONFIG.capsuleRadius;
        b.setTranslation({ x: pos.x, y: pos.y + capOffset, z: pos.z }, true);
        b.setNextKinematicTranslation({ x: pos.x, y: pos.y + capOffset, z: pos.z });
      }
    });
  }, [onRegisterSyncBody, playerPosRef, playerYawRef]);

  // Pooled dust/splash & expanding puddle ripple instanced meshes
  const { dustGeo, dustMat, rippleGeo, rippleMat } = useMemo(() => {
    const rGeo = new THREE.RingGeometry(0.14, 0.22, 24);
    rGeo.rotateX(-Math.PI / 2);
    return {
      dustGeo: new THREE.DodecahedronGeometry(0.075, 0),
      dustMat: new THREE.MeshBasicMaterial({
        color: '#bfb7a6',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
      rippleGeo: rGeo,
      rippleMat: new THREE.MeshBasicMaterial({
        color: '#c8d8eb',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    };
  }, []);

  const dustPoolRef = useRef<DustParticle[]>(
    Array.from({ length: DUST_COUNT }, () => ({
      active: false, age: 0, life: 0.5, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, scale: 1, isWet: false,
    })),
  );
  const ripplePoolRef = useRef<WaterRipple[]>(
    Array.from({ length: RIPPLE_COUNT }, () => ({
      active: false, age: 0, life: 0.75, x: 0, y: -50, z: 0,
    })),
  );

  useEffect(() => {
    return () => {
      dustGeo.dispose();
      dustMat.dispose();
      rippleGeo.dispose();
      rippleMat.dispose();
      playerFoliagePosRef.active = 0;
    };
  }, [dustGeo, dustMat, rippleGeo, rippleMat]);

  const spawnDust = (x: number, y: number, z: number, count: number, isWet: boolean, scale = 1) => {
    const pool = dustPoolRef.current;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < count; i++) {
      const p = pool[i];
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = 0.35 + Math.random() * 1.1;
      p.active = true;
      p.age = 0;
      p.life = 0.3 + Math.random() * 0.32;
      p.x = x + Math.cos(a) * 0.14;
      p.y = y + 0.06;
      p.z = z + Math.sin(a) * 0.14;
      p.vx = Math.cos(a) * spd;
      p.vy = isWet ? 1.05 + Math.random() * 0.9 : 0.35 + Math.random() * 0.5;
      p.vz = Math.sin(a) * spd;
      p.scale = scale * (isWet ? 0.65 : 1.0);
      p.isWet = isWet;
      spawned++;
    }
  };

  const spawnRipple = (x: number, y: number, z: number) => {
    const pool = ripplePoolRef.current;
    for (let i = 0; i < pool.length; i++) {
      const r = pool[i];
      if (!r.active) {
        r.active = true;
        r.age = 0;
        r.life = 0.72;
        r.x = x;
        r.y = y + 0.018;
        r.z = z;
        return;
      }
    }
  };

  // Initialize physics controller & input
  useEffect(() => {
    const pendingSpawn = useGameStore.getState().pendingLoadSpawn;
    const startPos: readonly [number, number, number] = pendingSpawn
      ? pendingSpawn.position
      : TEMPLE_SPAWN.position;
    const startYaw = pendingSpawn ? pendingSpawn.yaw : TEMPLE_SPAWN.playerYaw;
    const startCamYaw = pendingSpawn ? pendingSpawn.yaw + Math.PI : TEMPLE_SPAWN.cameraYaw;
    if (pendingSpawn) {
      useGameStore.getState().consumePendingLoadSpawn();
    }

    playerPosRef.current.set(startPos[0], startPos[1], startPos[2]);
    if (bodyRef.current) {
      const capOffset = MOVEMENT_CONFIG.standHalfHeight + MOVEMENT_CONFIG.capsuleRadius;
      bodyRef.current.setTranslation(
        { x: startPos[0], y: startPos[1] + capOffset, z: startPos[2] },
        true,
      );
      bodyRef.current.setNextKinematicTranslation({
        x: startPos[0],
        y: startPos[1] + capOffset,
        z: startPos[2],
      });
    }
    cameraRigRef.current.yaw = startCamYaw;
    cameraRigRef.current.pitch = TEMPLE_SPAWN.cameraPitch;
    cameraRigRef.current.distance = CAMERA_SETTINGS.defaultDistance;
    cameraRigRef.current.currentDist = CAMERA_SETTINGS.defaultDistance;
    cameraRigRef.current.shoulderSide = 1;
    cameraRigRef.current.currentShoulder = CAMERA_SETTINGS.shoulderOffset;
    yawRef.current = startYaw;
    if (playerYawRef) playerYawRef.current = startYaw;
    prevYawRef.current = startYaw;
    lastCamYawForTurnRef.current = startCamYaw;
    velRef.current.set(0, 0, 0);
    staminaRef.current.reset();
    traversalRef.current.cancel();
    isCrouchingRef.current = false;
    isSprintingRef.current = false;

    const cc = world.createCharacterController(0.025);
    cc.setUp({ x: 0, y: 1, z: 0 });
    cc.enableAutostep(MOVEMENT_CONFIG.stepHeight, 0.22, true);
    cc.enableSnapToGround(0.24);
    cc.setMaxSlopeClimbAngle(THREE.MathUtils.degToRad(MOVEMENT_CONFIG.maxSlopeDeg));
    cc.setMinSlopeSlideAngle(THREE.MathUtils.degToRad(52));
    cc.setApplyImpulsesToDynamicBodies(false);
    controllerRef.current = cc;

    const input = new PlayerInput();
    inputRef.current = input;
    input.attach(gl.domElement, {
      onPointerLockChange: (locked) => useGameStore.getState().setPointerLocked(locked),
      onEscape: () => {
        const gs = useGameStore.getState();
        if (gs.gameState === 'WEAPON_ACQUISITION_CINEMATIC') return;
        if (gs.gameState === 'INTERACTION') gs.endInteraction();
        else if (gs.gateMessageVisible) gs.setGateMessageVisible(false);
        else if (gs.gameState === 'GAMEPLAY') {
          input.exitPointerLock();
          gs.pauseGame();
        } else if (gs.gameState === 'PAUSED') gs.resumeGame();
        else if (gs.gameState === 'SETTINGS' && gs.settingsReturnState === 'PAUSED') gs.closeSettings();
      },
      onDebugToggle: () => useGameStore.getState().toggleDebug(),
      onAnyLook: () => useGameStore.getState().markTutorialStep('looked'),
      onShoulderSwitch: () => {
        cameraRigRef.current.shoulderSide =
          cameraRigRef.current.shoulderSide === 1 ? -1 : 1;
      },
    });

    const unsub = useGameStore.subscribe((state) => {
      if (state.gameState !== 'GAMEPLAY') input.clearAll();
      if (state.gameState === 'INTERACTION' && lastGameStateRef.current !== 'INTERACTION') {
        playerVisualRef.current?.triggerOneShot('Interact', 1.4);
      }
      // Keep SkeletonHelper strictly synced with F3 toggle
      playerVisualRef.current?.setSkeletonVisible(state.debugSkeleton);
      lastGameStateRef.current = state.gameState;
    });

    return () => {
      unsub();
      input.exitPointerLock();
      input.detach();
      inputRef.current = null;
      playerColliderRef.current = null;
      if (controllerRef.current) {
        try {
          world.removeCharacterController(controllerRef.current);
        } catch {
          // Disposing
        }
        controllerRef.current = null;
      }
    };
  }, [gl.domElement, world, cameraRigRef, playerPosRef, playerYawRef, playerColliderRef, isCrouchingRef, isSprintingRef]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    const gs = useGameStore.getState();
    const gameState = gs.gameState;

    // FPS counter
    fpsAccumRef.current.frames += 1;
    fpsAccumRef.current.time += dt;
    if (fpsAccumRef.current.time >= 0.45) {
      fpsAccumRef.current.fps = Math.round(
        fpsAccumRef.current.frames / Math.max(0.01, fpsAccumRef.current.time),
      );
      fpsAccumRef.current.frameMs = +(
        (fpsAccumRef.current.time / Math.max(1, fpsAccumRef.current.frames)) *
        1000
      ).toFixed(1);
      fpsAccumRef.current.frames = 0;
      fpsAccumRef.current.time = 0;
    }

    // Update pooled VFX (dust/splashes + water puddle rings)
    if (gameState !== 'PAUSED') {
      if (dustMeshRef.current) {
        const pool = dustPoolRef.current;
        let dirty = false;
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          if (!p.active) continue;
          p.age += dt;
          if (p.age >= p.life) {
            p.active = false;
            _dummy.position.set(0, -50, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            p.vy -= (p.isWet ? 6.5 : 1.05) * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            const fade = 1 - p.age / p.life;
            _dummy.position.set(p.x, p.y, p.z);
            _dummy.scale.setScalar(p.scale * (0.55 + (1 - fade) * 1.45) * fade);
          }
          _dummy.updateMatrix();
          dustMeshRef.current.setMatrixAt(i, _dummy.matrix);
          dirty = true;
        }
        if (dirty) dustMeshRef.current.instanceMatrix.needsUpdate = true;
      }

      if (rippleMeshRef.current) {
        const rPool = ripplePoolRef.current;
        let rDirty = false;
        for (let i = 0; i < rPool.length; i++) {
          const r = rPool[i];
          if (!r.active) continue;
          r.age += dt;
          if (r.age >= r.life) {
            r.active = false;
            _dummy.position.set(0, -50, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            const t = r.age / r.life;
            _dummy.position.set(r.x, r.y, r.z);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(0.5 + t * 2.8);
          }
          _dummy.updateMatrix();
          rippleMeshRef.current.setMatrixAt(i, _dummy.matrix);
          rDirty = true;
        }
        if (rDirty) rippleMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    const visual = playerVisualRef.current;
    const body = bodyRef.current;
    const cc = controllerRef.current;
    const input = inputRef.current;
    if (!body || !cc || !input) return;

    if (body.numColliders() > 0 && !playerColliderRef.current) {
      playerColliderRef.current = body.collider(0);
    }

    if (visualGroupRef.current) {
      visualGroupRef.current.position.copy(playerPosRef.current);
      visualGroupRef.current.rotation.y = yawRef.current;
    }

    if (gameState === 'PAUSED' || gameState === 'CHAPTER_INTRO' || gameState === 'SETTINGS') {
      if (interactHeldRef) interactHeldRef.current = false;
      return;
    }

    const windBoost = gs.environmentFlags.windStrengthened ? 0.85 : 0;

    // WEAPON_ACQUISITION_CINEMATIC: disable gameplay controls, keep skeletal overrides/markings/cloth alive!
    if (gameState === 'WEAPON_ACQUISITION_CINEMATIC') {
      if (interactHeldRef) interactHeldRef.current = false;
      if (groundedOutRef) groundedOutRef.current = true;
      if (playerYawRef) yawRef.current = playerYawRef.current;
      if (visualGroupRef.current) {
        visualGroupRef.current.position.copy(playerPosRef.current);
        visualGroupRef.current.rotation.y = yawRef.current;
      }
      visual?.updateRig({
        dt,
        state: 'IDLE',
        horizSpeed: 0,
        vertVel: 0,
        isMovingBackward: false,
        isCrouching: false,
        hasInput: false,
        worldVel: velRef.current.set(0, 0, 0),
        playerPos: playerPosRef.current,
        playerYaw: yawRef.current,
        world,
        rapier,
        excludeCollider: playerColliderRef.current,
        ikGlobalWeight: 1,
        windBoost: 0.72,
      });
      return;
    }

    // INTERACTION mode: reverent facing toward DIVYADHANU
    if (gameState === 'INTERACTION') {
      if (interactHeldRef) interactHeldRef.current = false;
      const [bx, , bz] = SCENE_LAYOUT.pedestalPos;
      const toBowYaw = Math.atan2(bx - playerPosRef.current.x, bz - playerPosRef.current.z);
      yawRef.current = dampAngle(yawRef.current, toBowYaw, 6, dt);
      if (playerYawRef) playerYawRef.current = yawRef.current;
      visual?.updateRig({
        dt,
        state: 'INTERACTING',
        horizSpeed: 0,
        vertVel: 0,
        isMovingBackward: false,
        isCrouching: false,
        hasInput: false,
        worldVel: velRef.current.set(0, 0, 0),
        playerPos: playerPosRef.current,
        playerYaw: yawRef.current,
        world,
        rapier,
        excludeCollider: playerColliderRef.current,
        ikGlobalWeight: 1,
        windBoost,
      });
      return;
    }

    // 1. INPUT PROCESSING
    const inp = input.sample(dt);
    const rig = cameraRigRef.current;

    if (inp.lookDeltaX !== 0 || inp.lookDeltaY !== 0) {
      rig.yaw -= inp.lookDeltaX * CAMERA_SETTINGS.mouseYawSpeed * mouseSensitivity;
      rig.pitch = THREE.MathUtils.clamp(
        rig.pitch + inp.lookDeltaY * CAMERA_SETTINGS.mousePitchSpeed * mouseSensitivity,
        CAMERA_SETTINGS.minPitch,
        CAMERA_SETTINGS.maxPitch,
      );
    }
    if (inp.zoomDelta !== 0) {
      rig.distance = THREE.MathUtils.clamp(
        rig.distance + inp.zoomDelta,
        CAMERA_SETTINGS.minDistance,
        CAMERA_SETTINGS.maxDistance,
      );
    }
    if (interactHeldRef) interactHeldRef.current = inp.interactHeld;
    if (groundedOutRef) groundedOutRef.current = groundedRef.current;
    if (inp.interactPressed) onInteractRequest();
    if (gs.bowAcquired) {
      if (inp.equipPressed) weaponManager.startEquip();
      if (inp.stowPressed) weaponManager.startStow();
    }

    // Update live debug toggle on skeleton helper
    visual?.setSkeletonVisible(gs.debugSkeleton);

    const traversal = traversalRef.current;
    const capsuleCenterOffset = MOVEMENT_CONFIG.standHalfHeight + MOVEMENT_CONFIG.capsuleRadius;

    // 2–3. ACTIVE TRAVERSAL ARC (Vault / Climb Ledge)
    if (traversal.isActive()) {
      const kind = traversal.plan?.kind ?? 'vault';
      yawRef.current = dampAngle(yawRef.current, traversal.plan?.faceYaw ?? yawRef.current, 14, dt);
      const stillRunning = traversal.step(dt, playerPosRef.current);
      velRef.current.set(0, 0, 0);
      body.setNextKinematicTranslation({
        x: playerPosRef.current.x,
        y: playerPosRef.current.y + capsuleCenterOffset,
        z: playerPosRef.current.z,
      });
      traversalDebugRef.current = traversal.debug;

      visual?.updateRig({
        dt,
        state: kind === 'vault' ? 'VAULTING' : 'CLIMBING',
        horizSpeed: 0,
        vertVel: 0,
        isMovingBackward: false,
        isCrouching: false,
        hasInput: true,
        worldVel: velRef.current,
        playerPos: playerPosRef.current,
        playerYaw: yawRef.current,
        world,
        rapier,
        excludeCollider: playerColliderRef.current,
        ikGlobalWeight: 0,
        windBoost,
      });

      if (!stillRunning) {
        if (gs.bowAcquired) weaponManager.exitTwoHandTraversal();
        const surf = getSurfaceAtPosition(playerPosRef.current.x, playerPosRef.current.z);
        playerAudio.playLand(surf, 3.2);
        spawnDust(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z, 5, surf === 'water', 0.9);
      }
      return;
    }

    // 2. MOVEMENT INTENTION & MOMENTUM
    computeCameraRelativeWishDir(rig.yaw, inp.moveX, inp.moveZ, _wishDir);
    const isMovingInput = _wishDir.lengthSq() > 0.01;
    if (isMovingInput) gs.markTutorialStep('moved');

    // Chapter I objective progression near sacred altar
    const distToAltar = Math.hypot(
      playerPosRef.current.x - SCENE_LAYOUT.pedestalPos[0],
      playerPosRef.current.z - SCENE_LAYOUT.pedestalPos[2],
    );
    if (gs.objective === 'explore_temple' && (distToAltar <= 11.5 || playerPosRef.current.z < 9.5)) {
      gs.advanceObjective('approach_altar');
    } else if (gs.objective === 'approach_altar' && distToAltar <= 5.2) {
      gs.advanceObjective('examine_bow');
    }

    if (dodgeCooldownRef.current > 0) dodgeCooldownRef.current = Math.max(0, dodgeCooldownRef.current - dt);

    // Crouch toggle with headroom check
    if (inp.crouchToggled && dodgeTimerRef.current <= 0 && groundedRef.current) {
      if (isCrouchingRef.current) {
        if (hasHeadroomToStand(world, rapier, playerPosRef.current, playerColliderRef.current)) {
          isCrouchingRef.current = false;
        }
      } else {
        isCrouchingRef.current = true;
        gs.markTutorialStep('crouched');
      }
    }

    const stamina = staminaRef.current;
    const wantsSprint =
      inp.sprint && isMovingInput && !inp.slowWalk && dodgeTimerRef.current <= 0 && groundedRef.current;
    if (wantsSprint && isCrouchingRef.current) {
      if (hasHeadroomToStand(world, rapier, playerPosRef.current, playerColliderRef.current)) {
        isCrouchingRef.current = false;
      }
    }
    const actuallySprinting = wantsSprint && !isCrouchingRef.current && stamina.canSprint();
    isSprintingRef.current = actuallySprinting;
    if (actuallySprinting) gs.markTutorialStep('sprinted');

    stamina.update(dt, actuallySprinting);
    if (stamina.exhausted && !wasExhaustedRef.current) {
      playerAudio.playRecoveryBreath();
    }
    wasExhaustedRef.current = stamina.exhausted;

    // Directional Dodge trigger (Forward / Backward / Left / Right!)
    if (
      inp.dodgeBuffered &&
      dodgeTimerRef.current <= 0 &&
      dodgeCooldownRef.current <= 0 &&
      groundedRef.current &&
      stamina.canDodge()
    ) {
      if (stamina.consumeDodge()) {
        input.consumeDodgeBuffer();
        dodgeTimerRef.current = MOVEMENT_CONFIG.dodgeDurationSec;
        dodgeCooldownRef.current = MOVEMENT_CONFIG.dodgeCooldownSec + MOVEMENT_CONFIG.dodgeDurationSec;
        isCrouchingRef.current = false;

        let dodgeClip: PlayerAnimName = 'DodgeForward';
        if (isMovingInput) {
          dodgeDirRef.current.copy(_wishDir);
          if (Math.abs(inp.moveX) > Math.abs(inp.moveZ) + 0.15) {
            dodgeClip = inp.moveX < 0 ? 'DodgeLeft' : 'DodgeRight';
          } else if (inp.moveZ < -0.2) {
            dodgeClip = 'DodgeBackward';
          } else {
            dodgeClip = 'DodgeForward';
          }
        } else {
          dodgeDirRef.current.set(Math.sin(yawRef.current), 0, Math.cos(yawRef.current));
        }

        if (dodgeClip === 'DodgeForward') {
          yawRef.current = Math.atan2(dodgeDirRef.current.x, dodgeDirRef.current.z);
        }
        visual?.triggerOneShot(dodgeClip, MOVEMENT_CONFIG.dodgeDurationSec);
        playerAudio.playDodgeRoll();
        gs.markTutorialStep('dodged');
        const surf = getSurfaceAtPosition(playerPosRef.current.x, playerPosRef.current.z);
        spawnDust(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z, 6, surf === 'water', 1.15);
      }
    }

    const vel = velRef.current;
    const prevHorizSpeed = Math.hypot(vel.x, vel.z);

    // Start/Stop momentum transition clips
    if (groundedRef.current && dodgeTimerRef.current <= 0 && !isCrouchingRef.current) {
      if (isMovingInput && !wasMovingInputRef.current && prevHorizSpeed < 0.8) {
        visual?.triggerOneShot(actuallySprinting ? 'StartRun' : 'StartWalk');
      } else if (!isMovingInput && wasMovingInputRef.current) {
        if (wasMovingFastRef.current) visual?.triggerOneShot('StopRun');
        else if (prevHorizSpeed > 1.3) visual?.triggerOneShot('StopWalk');
      }
    }
    wasMovingInputRef.current = isMovingInput;
    wasMovingFastRef.current = actuallySprinting || prevHorizSpeed > 4.2;

    if (dodgeTimerRef.current > 0) {
      dodgeTimerRef.current = Math.max(0, dodgeTimerRef.current - dt);
      const tNorm = 1 - dodgeTimerRef.current / MOVEMENT_CONFIG.dodgeDurationSec;
      const spdMult = tNorm < 0.72 ? 1.18 : 1.18 * (1 - (tNorm - 0.72) / 0.28) * 0.7 + 0.2;
      vel.x = dodgeDirRef.current.x * MOVEMENT_CONFIG.dodgeSpeed * spdMult;
      vel.z = dodgeDirRef.current.z * MOVEMENT_CONFIG.dodgeSpeed * spdMult;
    } else {
      let targetSpeed = 0;
      if (isMovingInput) {
        if (isCrouchingRef.current) targetSpeed = MOVEMENT_CONFIG.crouchSpeed;
        else if (actuallySprinting) targetSpeed = MOVEMENT_CONFIG.sprintSpeed;
        else if (inp.slowWalk) targetSpeed = MOVEMENT_CONFIG.slowWalkSpeed;
        else targetSpeed = MOVEMENT_CONFIG.jogSpeed;
      }

      const targetVx = _wishDir.x * targetSpeed;
      const targetVz = _wishDir.z * targetSpeed;
      const rate = groundedRef.current
        ? isMovingInput
          ? actuallySprinting
            ? MOVEMENT_CONFIG.runAccel * 0.45
            : MOVEMENT_CONFIG.walkAccel * 0.5
          : MOVEMENT_CONFIG.groundDecel * 0.55
        : MOVEMENT_CONFIG.airAccel;
      const alpha = 1 - Math.exp(-rate * dt);
      vel.x += (targetVx - vel.x) * alpha;
      vel.z += (targetVz - vel.z) * alpha;

      // Smooth facing toward move direction (with pivot check on sharp 180° reversals)
      if (isMovingInput) {
        const desiredYaw = Math.atan2(_wishDir.x, _wishDir.z);
        yawRef.current = dampAngle(yawRef.current, desiredYaw, MOVEMENT_CONFIG.rotationSmoothness, dt);
      } else if (groundedRef.current && prevHorizSpeed < 0.15 && !inp.hasPointerDrag) {
        // Turn-in-place clip hint if camera rotated drastically while stationary
        const camDelta = angleDiff(lastCamYawForTurnRef.current, rig.yaw);
        if (Math.abs(camDelta) > Math.PI * 0.55) {
          lastCamYawForTurnRef.current = rig.yaw;
          visual?.triggerOneShot(
            Math.abs(camDelta) > Math.PI * 0.85
              ? 'Turn180'
              : camDelta > 0
                ? 'TurnLeft90'
                : 'TurnRight90',
          );
        }
      }
    }

    // Coyote time + Contextual Vault / Climb / Jump on Space
    if (groundedRef.current) coyoteTimerRef.current = MOVEMENT_CONFIG.coyoteTimeSec;
    else if (coyoteTimerRef.current > 0) coyoteTimerRef.current = Math.max(0, coyoteTimerRef.current - dt);

    if (inp.jumpBuffered && dodgeTimerRef.current <= 0) {
      // First check contextual Vault / Ledge Climb straight ahead!
      const probeYaw = isMovingInput ? Math.atan2(_wishDir.x, _wishDir.z) : yawRef.current;
      const plan = traversal.detect({
        world,
        rapier,
        playerPos: playerPosRef.current,
        moveYaw: probeYaw,
        excludeCollider: playerColliderRef.current,
      });
      traversalDebugRef.current = traversal.debug;

      if (plan) {
        input.consumeJumpBuffer();
        if (gs.bowAcquired) weaponManager.enterTwoHandTraversal();
        traversal.start(plan);
        isCrouchingRef.current = false;
        visual?.triggerOneShot(plan.kind === 'vault' ? 'Vault' : 'ClimbLedge', plan.duration);
        playerAudio.playJump();
        gs.markTutorialStep('jumped');
        return;
      }

      if (coyoteTimerRef.current > 0) {
        input.consumeJumpBuffer();
        coyoteTimerRef.current = 0;
        groundedRef.current = false;
        isCrouchingRef.current = false;
        vel.y = MOVEMENT_CONFIG.jumpVelocity;
        visual?.triggerOneShot('JumpStart', 0.22);
        playerAudio.playJump();
        gs.markTutorialStep('jumped');
        const surf = getSurfaceAtPosition(playerPosRef.current.x, playerPosRef.current.z);
        spawnDust(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z, 5, surf === 'water', 0.9);
      }
    }

    // Gravity
    const gravMult = vel.y < 0 ? MOVEMENT_CONFIG.fallGravityMultiplier : 1.0;
    vel.y = Math.max(-MOVEMENT_CONFIG.terminalFallSpeed, vel.y - MOVEMENT_CONFIG.gravity * gravMult * dt);
    if (vel.y < peakFallSpeedRef.current) peakFallSpeedRef.current = vel.y;

    // Crouch collider height edge swap
    if (isCrouchingRef.current !== prevCrouchRef.current) {
      prevCrouchRef.current = isCrouchingRef.current;
      playerColliderRef.current = null;
      setCrouchCollider(isCrouchingRef.current);
    }

    // 3. PHYSICS SIMULATION
    if (body.numColliders() === 0) return;
    const collider = body.collider(0);
    cc.computeColliderMovement(collider, { x: vel.x * dt, y: vel.y * dt, z: vel.z * dt });
    const move = cc.computedMovement();
    const ccGrounded = cc.computedGrounded();

    // Detect if blocked against a wall (suppresses footsteps!)
    const actualMovedHoriz = Math.hypot(move.x, move.z);
    const requestedHoriz = Math.hypot(vel.x * dt, vel.z * dt);
    const wallBlocked = requestedHoriz > 0.01 && actualMovedHoriz < requestedHoriz * 0.2;

    playerPosRef.current.x += move.x;
    playerPosRef.current.y += move.y;
    playerPosRef.current.z += move.z;

    if (ccGrounded && vel.y <= 0) vel.y = -0.15;

    const gDist = probeGroundDistance(world, rapier, playerPosRef.current, playerColliderRef.current, 0.25);
    groundedRef.current = ccGrounded || (vel.y <= 0.1 && gDist !== null && gDist < 0.12);

    body.setNextKinematicTranslation({
      x: playerPosRef.current.x,
      y: playerPosRef.current.y + capsuleCenterOffset,
      z: playerPosRef.current.z,
    });

    // Fall safety respawn
    if (playerPosRef.current.y < TEMPLE_SPAWN.fallRespawnY) {
      playerPosRef.current.set(...TEMPLE_SPAWN.position);
      vel.set(0, 0, 0);
      yawRef.current = TEMPLE_SPAWN.playerYaw;
      body.setTranslation(
        {
          x: TEMPLE_SPAWN.position[0],
          y: TEMPLE_SPAWN.position[1] + capsuleCenterOffset,
          z: TEMPLE_SPAWN.position[2],
        },
        true,
      );
    }

    // Landing detection (Soft vs Heavy)
    if (groundedRef.current && !wasGroundedRef.current && Math.abs(peakFallSpeedRef.current) > 2.2) {
      const fallSpd = Math.abs(peakFallSpeedRef.current);
      const isHeavy = fallSpd > 7.2;
      const surf = getSurfaceAtPosition(playerPosRef.current.x, playerPosRef.current.z);
      playerAudio.playLand(surf, fallSpd);
      spawnDust(
        playerPosRef.current.x,
        playerPosRef.current.y,
        playerPosRef.current.z,
        isHeavy ? 10 : 5,
        surf === 'water',
        isHeavy ? 1.45 : 0.9,
      );
      if (surf === 'water') spawnRipple(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z);
      rig.landDip = Math.min(0.28, fallSpd * 0.025);
      if (isHeavy) rig.shakeTrauma = Math.min(1, rig.shakeTrauma + 0.55);
      visual?.triggerOneShot(isHeavy ? 'LandHeavy' : 'LandSoft', isHeavy ? 0.44 : 0.26);
      peakFallSpeedRef.current = 0;
    } else if (groundedRef.current) {
      peakFallSpeedRef.current = 0;
    }
    wasGroundedRef.current = groundedRef.current;

    // 4. TRANSFORM SYNC & VEGETATION INTERACTION
    playerFoliagePosRef.x = playerPosRef.current.x;
    playerFoliagePosRef.y = playerPosRef.current.y;
    playerFoliagePosRef.z = playerPosRef.current.z;
    playerFoliagePosRef.active = 1;

    // 5–8. ANIMATION STATE MACHINE + MIXER + TWO-BONE FOOT IK + SECONDARY CLOTH
    const horizSpeed = Math.hypot(vel.x, vel.z);
    let mState: MovementState = 'IDLE';
    if (dodgeTimerRef.current > 0) mState = 'DODGING';
    else if (!groundedRef.current) mState = 'AIRBORNE';
    else if (isCrouchingRef.current) mState = 'CROUCHING';
    else if (horizSpeed >= 0.2) mState = 'GROUNDED';

    const ikGlobalWeight =
      groundedRef.current && dodgeTimerRef.current <= 0 ? 1.0 : 0.0;

    const telemetry = visual?.updateRig({
      dt,
      state: mState,
      horizSpeed,
      vertVel: vel.y,
      isMovingBackward: inp.moveZ < -0.2,
      isCrouching: isCrouchingRef.current,
      hasInput: isMovingInput,
      worldVel: vel,
      playerPos: playerPosRef.current,
      playerYaw: yawRef.current,
      world,
      rapier,
      excludeCollider: playerColliderRef.current,
      ikGlobalWeight,
      windBoost,
    });
    if (playerYawRef) playerYawRef.current = yawRef.current;

    // Subtle directional turn leaning & breathing bob
    const yawRate = (yawRef.current - prevYawRef.current) / Math.max(dt, 0.001);
    prevYawRef.current = yawRef.current;
    const targetLean = THREE.MathUtils.clamp(-yawRate * horizSpeed * 0.005, -0.1, 0.1);
    leanRef.current += (targetLean - leanRef.current) * (1 - Math.exp(-9 * dt));
    breathTimerRef.current += dt * (actuallySprinting ? 4.8 : 1.5);
    visual?.setLeanAndBreath(leanRef.current, horizSpeed < 0.2 ? Math.sin(breathTimerRef.current) * 0.004 : 0);

    // Spatial surface-aware footsteps (suppressed when airborne, stationary, paused, or wall-blocked!)
    if (groundedRef.current && dodgeTimerRef.current <= 0 && horizSpeed > 0.32 && !wallBlocked) {
      const stepsPerSec =
        horizSpeed > 4.6 ? 3.55 : horizSpeed > 2.8 ? 2.6 : isCrouchingRef.current ? 1.55 : 1.95;
      stepPhaseAccumRef.current += dt * stepsPerSec;
      const halfStep = Math.floor(stepPhaseAccumRef.current);
      if (halfStep !== prevHalfStepRef.current) {
        prevHalfStepRef.current = halfStep;
        const surf = getSurfaceAtPosition(playerPosRef.current.x, playerPosRef.current.z);
        const stepVol = horizSpeed > 4.6 ? 0.95 : horizSpeed > 2.8 ? 0.72 : 0.48;
        footstepSystem.playStep(surf, stepVol, isCrouchingRef.current);
        if (surf === 'water') {
          spawnRipple(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z);
          spawnDust(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z, 3, true, 0.75);
        } else if (horizSpeed > 4.4 || surf === 'gravel') {
          spawnDust(playerPosRef.current.x, playerPosRef.current.y, playerPosRef.current.z, 2, false, horizSpeed > 4.4 ? 0.9 : 0.6);
        }
      }
    }

    // Low-frequency telemetry update (~12 Hz)
    snapshotAccumRef.current += dt;
    if (snapshotAccumRef.current >= 0.08) {
      snapshotAccumRef.current = 0;
      const surf = getSurfaceAtPosition(playerPosRef.current.x, playerPosRef.current.z);
      const ikDbg = visual?.getFootIKDebug();
      const weightText = telemetry
        ? Object.entries(telemetry.weights)
            .map(([k, v]) => `${k}: ${Number(v).toFixed(2)}`)
            .join(', ')
        : 'Idle: 1.00';

      _tmpPos.copy(playerPosRef.current);
      usePlayerStore.getState().updateSnapshot({
        stamina: stamina.current,
        maxStamina: stamina.max,
        staminaExhausted: stamina.exhausted,
        position: [+_tmpPos.x.toFixed(2), +_tmpPos.y.toFixed(2), +_tmpPos.z.toFixed(2)],
        velocity: [+vel.x.toFixed(2), +vel.y.toFixed(2), +vel.z.toFixed(2)],
        speed: +horizSpeed.toFixed(2),
        grounded: groundedRef.current,
        crouching: isCrouchingRef.current,
        sprinting: actuallySprinting,
        dodging: dodgeTimerRef.current > 0,
        animation: telemetry?.primaryClip ?? 'Idle',
        movementState: mState,
        blendWeightsText: weightText || 'Idle: 1.00',
        leftFootContact: telemetry?.leftFootContact ?? 1,
        rightFootContact: telemetry?.rightFootContact ?? 1,
        slopeDeg: ikDbg?.slopeDeg ?? 0,
        shoulderSide: rig.shoulderSide === 1 ? 'right' : 'left',
        traversalActive: traversal.isActive() ? traversal.plan?.kind ?? 'active' : 'none',
        cameraMode: input.isPointerLocked() ? 'pointer_lock' : 'drag_orbit',
        surfaceType: surf,
        fps: fpsAccumRef.current.fps,
        frameTimeMs: fpsAccumRef.current.frameMs,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      });
    }
  });

  const capsuleCenterOffset = MOVEMENT_CONFIG.standHalfHeight + MOVEMENT_CONFIG.capsuleRadius;

  return (
    <>
      <RigidBody
        ref={bodyRef}
        type="kinematicPosition"
        colliders={false}
        position={[
          TEMPLE_SPAWN.position[0],
          TEMPLE_SPAWN.position[1] + capsuleCenterOffset,
          TEMPLE_SPAWN.position[2],
        ]}
        name="player_veer_body"
      >
        <CapsuleCollider
          key={crouchCollider ? 'veer_col_crouch' : 'veer_col_stand'}
          args={[
            crouchCollider ? MOVEMENT_CONFIG.crouchHalfHeight : MOVEMENT_CONFIG.standHalfHeight,
            MOVEMENT_CONFIG.capsuleRadius,
          ]}
          position={[
            0,
            crouchCollider
              ? MOVEMENT_CONFIG.crouchHalfHeight - MOVEMENT_CONFIG.standHalfHeight
              : 0,
            0,
          ]}
        />
      </RigidBody>

      <group
        ref={visualGroupRef}
        position={[...TEMPLE_SPAWN.position]}
        rotation={[0, TEMPLE_SPAWN.playerYaw, 0]}
        name="player_veer_visual"
      >
        <Player
          ref={playerVisualRef}
          maxAnisotropy={maxAnisotropy}
          onReady={() => {
            const st = useGameStore.getState();
            if (st.bowAcquired) {
              playerVisualRef.current?.setMarkingsState('DORMANT');
              playerVisualRef.current?.setMarkingsProgress(1);
            }
          }}
        />
      </group>

      {/* Pooled footstep dust/splash particles */}
      <instancedMesh ref={dustMeshRef} args={[dustGeo, dustMat, DUST_COUNT]} frustumCulled={false} />
      {/* Pooled expanding water puddle ripple rings */}
      <instancedMesh ref={rippleMeshRef} args={[rippleGeo, rippleMat, RIPPLE_COUNT]} frustumCulled={false} />
    </>
  );
}
