import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useRapier } from '@react-three/rapier';
import { MOVEMENT_CONFIG } from './PlayerMovement';
import { buildHumanoidRigMap, HumanoidRigMap } from './HumanoidRig';
import { buildVeerAnimationClips, PlayerAnimName } from './PlayerAnimations';
import { AnimationStateMachine, BlendTelemetry, MovementState } from './AnimationStateMachine';
import { FootIKDebugState, FootIKSolver } from './FootIK';
import { attachSecondaryClothShaders, SecondaryClothUniforms } from './SecondaryCloth';

const MODEL_URL = '/models/veer.glb';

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
  }) => BlendTelemetry | null;
  triggerOneShot: (name: PlayerAnimName, durationOverride?: number) => void;
  cancelOneShot: () => void;
  setLeanAndBreath: (leanRad: number, breathOffset: number) => void;
  getFootIKDebug: () => FootIKDebugState | null;
  getAvailableClips: () => string[];
  setSkeletonVisible: (visible: boolean) => void;
  getLocomotionPhase: () => number;
}

interface LoadedPlayerAsset {
  scene: THREE.Group;
  rigMap: HumanoidRigMap;
  mixer: THREE.AnimationMixer;
  sm: AnimationStateMachine;
  footIK: FootIKSolver;
  cloth: SecondaryClothUniforms;
  skeletonHelper: THREE.SkeletonHelper;
  clipNames: string[];
}

/**
 * Playable Veer visual rig (1.82m tall, scale 0.968) with:
 * - Audited HumanoidRigMap preserving original bind pose & skin weights
 * - 31-clip biomechanical AnimationStateMachine (GLB native Idle + 30 synthesized clips)
 * - Analytical Two-Bone Leg IK + Foot Locking
 * - GPU Secondary Cloth motion on Veer_Sash, Veer_Topknot, and scabbard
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

        // 2. Build 31-clip biomechanical library on real skeleton
        const clips = buildVeerAnimationClips(rigMap, gltf.animations);
        const clipNames = Array.from(clips.keys());

        // 3. Create AnimationMixer + phase-synced state machine
        const mixer = new THREE.AnimationMixer(root);
        const sm = new AnimationStateMachine(mixer, clips);

        // 4. Create Two-Bone Foot IK solver & lock system
        const footIK = new FootIKSolver(rigMap);

        // 5. Attach waist-pinned cloth shader on Veer_Sash, Topknot & Scabbard
        const cloth = attachSecondaryClothShaders(root);

        // 6. Hidden skeleton helper (enabled only from F3 Debug Mode)
        const skeletonHelper = new THREE.SkeletonHelper(root);
        skeletonHelper.visible = false;

        built = { scene: root, rigMap, mixer, sm, footIK, cloth, skeletonHelper, clipNames };
        assetRef.current = built;
        setAsset(built);
        onReady?.(clipNames);
        console.info(
          `[THE LAST ASTRA] Phase 2.1 Rig ready (${clipNames.length} clips, thigh=${rigMap.thighLength.toFixed(3)}m, calf=${rigMap.calfLength.toFixed(3)}m)`,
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

        // 3. Secondary cloth & equipment motion transformed to Veer's local space
        timeRef.current += params.dt;
        cur.cloth.uClothTime.value = timeRef.current;
        const cosY = Math.cos(-params.playerYaw);
        const sinY = Math.sin(-params.playerYaw);
        const lx = params.worldVel.x * cosY - params.worldVel.z * sinY;
        const lz = params.worldVel.x * sinY + params.worldVel.z * cosY;
        cur.cloth.uClothVel.value.set(lx, params.worldVel.y, lz);
        cur.cloth.uClothGust.value = 1.0 + Math.min(1.6, params.horizSpeed * 0.24);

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
