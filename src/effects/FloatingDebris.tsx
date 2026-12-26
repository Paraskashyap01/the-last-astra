import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { getPolyHavenPBR } from '../utils/pbrLoader';
import { createSeededRandom } from '../utils/webgl';

interface FloatingDebrisProps {
  maxAnisotropy?: number;
  awakeningRef: React.MutableRefObject<AwakeningState>;
}

/**
 * Small ancient sandstone shards resting near DIVYADHANU's octagonal altar.
 * During phase 3-4 of the awakening cinematic they tremble, rise slightly,
 * and drift upward — settling cleanly back onto the dais when returning to menu.
 */
export function FloatingDebris({ maxAnisotropy = 8, awakeningRef }: FloatingDebrisProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const stonePBR = useMemo(
    () => getPolyHavenPBR('mossy_rock', 1, 1, maxAnisotropy),
    [maxAnisotropy],
  );
  const shardGeo = useMemo(() => new THREE.DodecahedronGeometry(0.08, 0), []);
  const shardMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: stonePBR.map,
        normalMap: stonePBR.normalMap,
        roughnessMap: stonePBR.roughnessMap,
        color: '#73706b',
        roughness: 0.88,
        metalness: 0.04,
      }),
    [stonePBR],
  );

  const count = 14;
  const specs = useMemo(() => {
    const rng = createSeededRandom(5107);
    const [px, py, pz] = SCENE_LAYOUT.pedestalPos;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const r = 1.45 + rng() * 0.85;
      return {
        bx: px + Math.cos(a) * r,
        by: py + 0.045,
        bz: pz + Math.sin(a) * r,
        sx: 0.7 + rng() * 0.9,
        sy: 0.45 + rng() * 0.6,
        sz: 0.65 + rng() * 0.85,
        rx: rng() * Math.PI,
        ry: rng() * Math.PI,
        rz: rng() * Math.PI,
        liftMax: 0.45 + rng() * 1.15,
        phase: rng() * Math.PI * 2,
      };
    });
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const timeRef = useRef(0);

  useEffect(() => {
    return () => {
      shardGeo.dispose();
      shardMat.dispose();
    };
  }, [shardGeo, shardMat]);

  useFrame((_state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    const lift = THREE.MathUtils.clamp(awakeningRef.current.debrisLift, 0, 1);

    for (let i = 0; i < count; i++) {
      const s = specs[i];
      const wobble = lift > 0.01 ? Math.sin(t * 2.1 + s.phase) * 0.06 * lift : 0;
      const y = s.by + lift * s.liftMax + wobble;
      dummy.position.set(s.bx, y, s.bz);
      dummy.rotation.set(
        s.rx + lift * (t * 0.4 + s.phase),
        s.ry + lift * (t * 0.35),
        s.rz + lift * 0.4,
      );
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[shardGeo, shardMat, count]}
      castShadow
      receiveShadow
      name="floating_debris_shards"
    />
  );
}
