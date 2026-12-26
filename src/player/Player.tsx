import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useRapier } from '@react-three/rapier';
import { MOVEMENT_CONFIG } from './PlayerMovement';
import { buildHumanoidRigMap, buildLocalQuatFromWorldDelta, HumanoidRigMap } from './HumanoidRig';
import { buildVeerAnimationClips, PlayerAnimName } from './PlayerAnimations';
import { AnimationStateMachine, BlendTelemetry, MovementState } from './AnimationStateMachine';
import { FootIKDebugState, FootIKSolver } from './FootIK';
import { attachSecondaryClothShaders, SecondaryClothUniforms } from './SecondaryCloth';
import { buildWeaponSockets, DiscoveredSockets, discoverFingerBones, FingerBoneEntry } from '../weapons/WeaponSocket';
import { weaponManager } from '../weapons/WeaponManager';
import { attachDivineMarkingsToVeer, DivineMarkingsHandle } from '../effects/DivineMarkings';
import { MarkingsIntensityState } from '../config/WeaponSocketOffsets';

const MODEL_URL = '/models/veer.glb';

export interface CinematicPoseOverride {
  headPitch: number;
  headYaw: number;
  rightArmRaise: number; // 0..1
  rightHandOpen: number; // 0..1
  leftArmRaise: number; // 0..1
  leftGripClose: number; // 0..1
  walkingStep: boolean;
  heroStance: number; // 0..1
}

export interface PlayerVisualHandle {
  updateRig: (params: {
    dt: number;
    state: MovementState;
    horizSpeed: number;
    vertVel: number;
    isMovingBackward: boolean;
    isCrouching: boolean;
    hasInput: boolean;
    worldVel: THREE.Vector3;
    playerPos: THREE.Vector3;
    playerYaw: number;
    world: ReturnType<typeof useRapier>['world'];
    rapier: ReturnType<typeof useRapier>['rapier'];
    excludeCollider?: unknown;
    ikGlobalWeight: number;
    windBoost?: number;
  }) => BlendTelemetry | null;
  triggerOneShot: (name: PlayerAnimName, durationOverride?: number) => void;
  cancelOneShot: () => void;
  setLeanAndBreath: (leanRad: number, breathOffset: number) => void;
  getFootIKDebug: () => FootIKDebugState | null;
  getAvailableClips: () => string[];
  setSkeletonVisible: (visible: boolean) => void;
  getLocomotionPhase: () => number;
  getSockets: () => DiscoveredSockets | null;
  setCinematicPose: (pose: CinematicPoseOverride | null) => void;
  setMarkingsProgress: (progress: number) => void;
  setMarkingsIntensity: (intensity: number) => void;
  setMarkingsState: (state: MarkingsIntensityState) => void;
}

interface LoadedPlayerAsset {
  scene: THREE.Group;
  rigMap: HumanoidRigMap;
  sockets: DiscoveredSockets;
  fingers: { left: FingerBoneEntry[]; right: FingerBoneEntry[] };
  markings: DivineMarkingsHandle | null;
  mixer: THREE.AnimationMixer;
  sm: AnimationStateMachine;
  footIK: FootIKSolver;
  cloth: SecondaryClothUniforms;
  skeletonHelper: THREE.SkeletonHelper;
  clipNames: string[];
}

const _qTmp = new THREE.Quaternion();
const _qCurl = new THREE.Quaternion();
const _eulerCurl = new THREE.Euler(0, 0, 0, 'XYZ');

/**
 * Playable Veer visual rig (1.82m tall, scale 0.968) with:
 * - Audited HumanoidRigMap preserving original bind pose & skin weights
 * - 31-clip biomechanical AnimationStateMachine (GLB native Idle + 30 synthesized clips)
 * - Analytical Two-Bone Leg IK + Foot Locking
 * - GPU Secondary Cloth motion on Veer_Sash, Veer_Topknot, and scabbard
 * - Discovered Weapon Sockets (LEFT_HAND, RIGHT_HAND, BACK, WAIST) + real Finger bones
 * - Deformation-compatible Skinned Divine Markings on right forearm
 * - Upper-body armed bow-carry & reach pose blending
 * - Optional THREE.SkeletonHelper for F3 Debug Mode
 */
export const Player = forwardRef<
  PlayerVisualHandle,
  { maxAnisotropy?: number; onReady?: (clipNames: string[]) => void }
>(function Player({ maxAnisotropy = 8, onReady }, ref) {
  const [asset, setAsset] = useState<LoadedPlayerAsset | null>(null);
  const assetRef = useRef<LoadedPlayerAsset | null>(null);
  const leanGroupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const cinematicPoseRef = useRef<CinematicPoseOverride | null>(null);

  useEffect(() => {
    let cancelled = false;
    let built: LoadedPlayerAsset | null = null;
    const loader = new GLTFLoader();

    loader.load(
      MODEL_URL,
      (gltf) => {
        if (cancelled) {
          disposeObject(gltf.scene);
          return;
        }

        const root = gltf.scene;
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
              (obj as THREE.SkinnedMesh).frustumCulled = false;
            }
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              const std = m as THREE.MeshStandardMaterial;
              if (std.map) std.map.anisotropy = maxAnisotropy;
              if (std.normalMap) std.normalMap.anisotropy = maxAnisotropy;
              if (std.roughnessMap) std.roughnessMap.anisotropy = maxAnisotropy;
              if (std.metalnessMap) std.metalnessMap.anisotropy = maxAnisotropy;
            }
          }
        });

        // 1. Audit pure bind/rest pose BEFORE creating mixer
        const rigMap = buildHumanoidRigMap(root);

        // 2. Discover weapon socket bones & real finger joints
        const sockets = buildWeaponSockets(rigMap);
        const fingers = discoverFingerBones(root);

        // 3. Attach deformation-compatible skinned sacred geometry markings on right forearm
        const markings = attachDivineMarkingsToVeer(root);

        // 4. Build 31-clip biomechanical library on real skeleton
        const clips = buildVeerAnimationClips(rigMap, gltf.animations);
        const clipNames = Array.from(clips.keys());

        // 5. Create AnimationMixer + phase-synced state machine
        const mixer = new THREE.AnimationMixer(root);
        const sm = new AnimationStateMachine(mixer, clips);

        // 6. Create Two-Bone Foot IK solver & lock system
        const footIK = new FootIKSolver(rigMap);

        // 7. Attach waist-pinned cloth shader on Veer_Sash, Topknot & Scabbard
        const cloth = attachSecondaryClothShaders(root);

        // 8. Hidden skeleton helper (enabled only from F3 Debug Mode)
        const skeletonHelper = new THREE.SkeletonHelper(root);
        skeletonHelper.visible = false;

        built = {
          scene: root,
          rigMap,
          sockets,
          fingers,
          markings,
          mixer,
          sm,
          footIK,
          cloth,
          skeletonHelper,
          clipNames,
        };
        assetRef.current = built;
        setAsset(built);
        onReady?.(clipNames);
        console.info(
          `[THE LAST ASTRA] Phase 2.2 Rig ready (${clipNames.length} clips, L/R fingers=${fingers.left.length}/${fingers.right.length}, markings=${Boolean(markings)})`,
        );
      },
      undefined,
      (err) => {
        console.warn('[THE LAST ASTRA] Failed to load gameplay veer.glb', err);
      },
    );

    return () => {
      cancelled = true;
      assetRef.current = null;
      if (built) {
        built.markings?.dispose();
        built.mixer.stopAllAction();
        built.mixer.uncacheRoot(built.scene);
        built.skeletonHelper.dispose();
        disposeObject(built.scene);
      }
    };
  }, [maxAnisotropy, onReady]);

  useImperativeHandle(
    ref,
    () => ({
      updateRig: (params) => {
        const cur = assetRef.current;
        if (!cur) return null;

        // 1. Update AnimationMixer via State Machine
        const telemetry = cur.sm.update({
          dt: params.dt,
          state: params.state,
          horizSpeed: params.horizSpeed,
          vertVel: params.vertVel,
          isMovingBackward: params.isMovingBackward,
          isCrouching: params.isCrouching,
          hasInput: params.hasInput,
        });

        // 2. Apply Two-Bone Foot IK + Foot Locking AFTER mixer update
        cur.footIK.solve({
          dt: params.dt,
          world: params.world,
          rapier: params.rapier,
          excludeCollider: params.excludeCollider,
          playerPos: params.playerPos,
          playerYaw: params.playerYaw,
          weightL: telemetry.leftFootContact,
          weightR: telemetry.rightFootContact,
          globalWeight: params.ikGlobalWeight,
        });

        const rig = cur.rigMap.bones;
        const cin = cinematicPoseRef.current;
        const wm = weaponManager.state;

        // 3. Apply Phase 2.2 Cinematic Pose Override OR Upper-Body Armed Bow Carry Layer
        if (cin) {
          if (rig.head) {
            buildLocalQuatFromWorldDelta(rig.head, cin.headPitch, cin.headYaw, 0, _qTmp);
            rig.head.bone.quaternion.slerp(_qTmp, 0.85);
          }
          if (rig.spine3 && cin.heroStance > 0.01) {
            buildLocalQuatFromWorldDelta(rig.spine3, -0.06 * cin.heroStance, 0.08 * cin.heroStance, 0, _qTmp);
            rig.spine3.bone.quaternion.slerp(_qTmp, cin.heroStance * 0.65);
          }
          // Right arm slowly rising forward toward the crystal
          if (rig.upperArmR && cin.rightArmRaise > 0.01) {
            buildLocalQuatFromWorldDelta(
              rig.upperArmR,
              -1.15 * cin.rightArmRaise,
              0.18 * cin.rightArmRaise,
              0.24 * cin.rightArmRaise,
              _qTmp,
            );
            rig.upperArmR.bone.quaternion.slerp(_qTmp, cin.rightArmRaise);
          }
          if (rig.lowerArmR && cin.rightArmRaise > 0.01) {
            buildLocalQuatFromWorldDelta(
              rig.lowerArmR,
              -0.28 * cin.rightArmRaise,
              0,
              0.08 * cin.rightArmRaise,
              _qTmp,
            );
            rig.lowerArmR.bone.quaternion.slerp(_qTmp, cin.rightArmRaise);
          }
          // Left arm rising gently to receive Divyadhanu
          if (rig.upperArmL && cin.leftArmRaise > 0.01) {
            buildLocalQuatFromWorldDelta(
              rig.upperArmL,
              -1.05 * cin.leftArmRaise,
              -0.2 * cin.leftArmRaise,
              -0.2 * cin.leftArmRaise,
              _qTmp,
            );
            rig.upperArmL.bone.quaternion.slerp(_qTmp, cin.leftArmRaise);
          }
          if (rig.lowerArmL && cin.leftArmRaise > 0.01) {
            buildLocalQuatFromWorldDelta(
              rig.lowerArmL,
              -0.55 * cin.leftArmRaise,
              0,
              -0.1 * cin.leftArmRaise,
              _qTmp,
            );
            rig.lowerArmL.bone.quaternion.slerp(_qTmp, cin.leftArmRaise);
          }
          // Open right hand fingers gently in Shot 2
          for (const f of cur.fingers.right) {
            const spread = (f.isThumb ? -0.25 : -0.18) * cin.rightHandOpen;
            _eulerCurl.set(0, 0, spread);
            _qCurl.setFromEuler(_eulerCurl);
            _qTmp.copy(f.qLRest).multiply(_qCurl).normalize();
            f.bone.quaternion.slerp(_qTmp, cin.rightHandOpen * 0.85);
          }
          // Close left hand fingers naturally around Divyadhanu grip in Shot 6
          for (const f of cur.fingers.left) {
            const curl = (f.isThumb ? 0.45 : 0.92) * cin.leftGripClose;
            _eulerCurl.set(0, 0, curl);
            _qCurl.setFromEuler(_eulerCurl);
            _qTmp.copy(f.qLRest).multiply(_qCurl).normalize();
            f.bone.quaternion.slerp(_qTmp, cin.leftGripClose * 0.92);
          }
        } else {
          // Gameplay Equip/Stow shoulder-reach animation layer
          if (wm.transitionMode !== 'none') {
            const reachPeak =
              wm.transitionMode === 'equipping'
                ? Math.sin(Math.min(1, wm.transitionElapsed / 0.72) * Math.PI)
                : Math.sin(Math.min(1, wm.transitionElapsed / 0.68) * Math.PI);
            if (rig.upperArmL) {
              buildLocalQuatFromWorldDelta(rig.upperArmL, -1.8 * reachPeak, -0.35 * reachPeak, -0.35 * reachPeak, _qTmp);
              rig.upperArmL.bone.quaternion.slerp(_qTmp, reachPeak * 0.85);
            }
            if (rig.lowerArmL) {
              buildLocalQuatFromWorldDelta(rig.lowerArmL, -1.25 * reachPeak, 0, 0, _qTmp);
              rig.lowerArmL.bone.quaternion.slerp(_qTmp, reachPeak * 0.85);
            }
          } else if (wm.armedPoseBlend > 0.01) {
            // Subtle upper-body armed bow-carry posture (reduces excessive left-arm swing & clears legs)
            const w = wm.armedPoseBlend;
            if (rig.clavicleL) {
              buildLocalQuatFromWorldDelta(rig.clavicleL, 0.03 * w, 0, -0.05 * w, _qTmp);
              rig.clavicleL.bone.quaternion.slerp(_qTmp, w * 0.65);
            }
            if (rig.upperArmL) {
              buildLocalQuatFromWorldDelta(rig.upperArmL, -0.32 * w, 0.14 * w, -0.26 * w, _qTmp);
              rig.upperArmL.bone.quaternion.slerp(_qTmp, w * 0.78);
            }
            if (rig.lowerArmL) {
              buildLocalQuatFromWorldDelta(rig.lowerArmL, -0.46 * w, 0.08 * w, -0.06 * w, _qTmp);
              rig.lowerArmL.bone.quaternion.slerp(_qTmp, w * 0.82);
            }
          }

          // Maintain tight left-hand finger grip whenever carrying DIVYADHANU
          if (wm.leftHandGrip > 0.01) {
            for (const f of cur.fingers.left) {
              const curl = (f.isThumb ? 0.45 : 0.92) * wm.leftHandGrip;
              _eulerCurl.set(0, 0, curl);
              _qCurl.setFromEuler(_eulerCurl);
              _qTmp.copy(f.qLRest).multiply(_qCurl).normalize();
              f.bone.quaternion.slerp(_qTmp, wm.leftHandGrip * 0.92);
            }
          }
        }

        // Refresh world matrices so WeaponAttachment & cameras read post-pose hand transforms
        cur.scene.updateMatrixWorld(true);

        // 4. Secondary cloth & equipment motion transformed to Veer's local space
        timeRef.current += params.dt;
        cur.cloth.uClothTime.value = timeRef.current;
        cur.markings?.setTime(timeRef.current);
        const cosY = Math.cos(-params.playerYaw);
        const sinY = Math.sin(-params.playerYaw);
        const lx = params.worldVel.x * cosY - params.worldVel.z * sinY;
        const lz = params.worldVel.x * sinY + params.worldVel.z * cosY;
        cur.cloth.uClothVel.value.set(lx, params.worldVel.y, lz);
        cur.cloth.uClothGust.value =
          1.0 + Math.min(1.6, params.horizSpeed * 0.24) + (params.windBoost ?? 0) * 0.95;

        return telemetry;
      },
      triggerOneShot: (name, dur) => {
        assetRef.current?.sm.triggerOneShot(name, dur);
      },
      cancelOneShot: () => {
        assetRef.current?.sm.cancelOneShot();
      },
      setLeanAndBreath: (leanRad, breathOffset) => {
        if (leanGroupRef.current) {
          leanGroupRef.current.rotation.z = leanRad;
          leanGroupRef.current.position.y = breathOffset;
        }
      },
      getFootIKDebug: () => assetRef.current?.footIK.debug ?? null,
      getAvailableClips: () => assetRef.current?.clipNames ?? [],
      setSkeletonVisible: (visible) => {
        if (assetRef.current) assetRef.current.skeletonHelper.visible = visible;
      },
      getLocomotionPhase: () => assetRef.current?.sm.getLocomotionPhase() ?? 0,
      getSockets: () => assetRef.current?.sockets ?? null,
      setCinematicPose: (pose) => {
        cinematicPoseRef.current = pose;
      },
      setMarkingsProgress: (progress) => {
        assetRef.current?.markings?.setProgress(progress);
      },
      setMarkingsIntensity: (intensity) => {
        assetRef.current?.markings?.setIntensity(intensity);
      },
      setMarkingsState: (state) => {
        assetRef.current?.markings?.setState(state);
      },
    }),
    [],
  );

  if (!asset) return null;

  return (
    <group ref={leanGroupRef} scale={MOVEMENT_CONFIG.veerGameplayScale}>
      <primitive object={asset.scene} />
      <primitive object={asset.skeletonHelper} />
    </group>
  );
});

function disposeObject(root: THREE.Object3D) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
      seenGeo.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m || seenMat.has(m)) continue;
      seenMat.add(m);
      const std = m as THREE.MeshStandardMaterial;
      for (const tex of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.aoMap, std.emissiveMap]) {
        if (tex && !seenTex.has(tex)) {
          seenTex.add(tex);
          tex.dispose();
        }
      }
      m.dispose();
    }
  });
}
