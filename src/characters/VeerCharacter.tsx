import { useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { VeerFallback } from './VeerFallback';

const MODEL_URL = '/models/veer.glb';
const VEER_GLB_SCALE = 1.32;

interface LoadedVeer {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer;
  action: THREE.AnimationAction | null;
}

/**
 * Rigged, skinned, clothed Veer loaded locally from `/models/veer.glb` (Phase 1.2).
 *
 * Asset provenance (see `public/models/PROVENANCE.md`):
 * - Base humanoid & skin/eye textures: Quaternius Universal Base Characters (CC0 1.0).
 * - Original fitted armour, dhoti, sash, bracers, boots, hair, topknot, sunburst emblem,
 *   talwar scabbard, heroic 3/4 stance & seamless 5-second `Idle` clip authored offline
 *   via `scripts/build-veer-glb.ts`.
 *
 * Falls back strictly on load failure to `VeerFallback` (Phase 1.1b procedural character).
 */
export function VeerCharacter({ maxAnisotropy = 8 }: { maxAnisotropy?: number }) {
  const [loaded, setLoaded] = useState<LoadedVeer | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let instance: LoadedVeer | null = null;
    const loader = new GLTFLoader();

    loader.load(
      MODEL_URL,
      (gltf) => {
        if (cancelled) {
          disposeSceneResources(gltf.scene);
          return;
        }

        const root = gltf.scene;
        let nodes = 0;
        let meshes = 0;
        const uniqueSkins = new Set<string>();
        const uniqueBones = new Set<string>();

        root.traverse((obj) => {
          nodes++;
          if ((obj as THREE.Mesh).isMesh) {
            meshes++;
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
              const skinned = obj as THREE.SkinnedMesh;
              skinned.frustumCulled = false;
              if (skinned.skeleton) {
                uniqueSkins.add(skinned.skeleton.uuid);
                skinned.skeleton.bones.forEach((b) => uniqueBones.add(b.name));
              }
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

        const mixer = new THREE.AnimationMixer(root);
        const idleClip =
          THREE.AnimationClip.findByName(gltf.animations, 'Idle') ??
          gltf.animations[0] ??
          null;
        let action: THREE.AnimationAction | null = null;
        if (idleClip) {
          action = mixer.clipAction(idleClip);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.clampWhenFinished = false;
          action.play();
          // Evaluate exact t = 0 immediately so the first rendered frame is in heroic pose
          mixer.update(0);
        }

        const clipNames = gltf.animations.map((a) => a.name);
        console.info(
          `[THE LAST ASTRA] Loaded veer.glb (${nodes} nodes, ${meshes} meshes, ${uniqueSkins.size} skin${uniqueSkins.size === 1 ? '' : 's'}, ${uniqueBones.size} bones, ${gltf.animations.length} clip${gltf.animations.length === 1 ? '' : 's'}${clipNames.length ? `: ${clipNames.join(', ')}` : ''})`,
        );

        instance = { scene: root, mixer, action };
        setLoaded(instance);
      },
      undefined,
      (err) => {
        if (cancelled) return;
        console.warn(
          '[THE LAST ASTRA] Failed to load /models/veer.glb; falling back to procedural Veer silhouette.',
          err,
        );
        setFailed(true);
      },
    );

    return () => {
      cancelled = true;
      if (instance) {
        instance.mixer.stopAllAction();
        instance.mixer.uncacheRoot(instance.scene);
        disposeSceneResources(instance.scene);
      }
    };
  }, [maxAnisotropy]);

  useFrame((_state, delta) => {
    if (!loaded) return;
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    loaded.mixer.update(dt);
  });

  if (failed) {
    return <VeerFallback maxAnisotropy={maxAnisotropy} />;
  }

  if (!loaded) {
    return null;
  }

  const [vx, vy, vz] = SCENE_LAYOUT.veerPos;

  return (
    <group
      name="character_veer_glb"
      position={[vx, vy, vz]}
      rotation={[0, SCENE_LAYOUT.veerYaw, 0]}
      scale={VEER_GLB_SCALE}
    >
      <primitive object={loaded.scene} />
    </group>
  );
}

function disposeSceneResources(root: THREE.Object3D) {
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
