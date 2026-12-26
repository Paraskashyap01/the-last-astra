import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { getPolyHavenPBR } from '../utils/pbrLoader';
import { createSeededRandom } from '../utils/webgl';

interface LevitatingDebrisProps {
  maxAnisotropy?: number;
  awakeningRef: React.MutableRefObject<AwakeningState>;
}

const COUNT = 22;

/**
 * Deterministic courtyard stone pebbles & dust motes that tremble during Shot 4,
 * levitate through Shots 5–6, and fall naturally back to the courtyard on Shot 7 shockwave.
 */
export function LevitatingDebris({ maxAnisotropy = 8, awakeningRef }: LevitatingDebrisProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const stonePBR = useMemo(() => getPolyHavenPBR('mossy_rock', 1, 1, maxAnisotropy), [maxAnisotropy]);
  const geo = useMemo(() => new THREE.DodecahedronGeometry(0.068, 0), []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: stonePBR.map,
        normalMap: stonePBR.normalMap,
        roughnessMap: stonePBR.roughnessMap,
        color: '#6e6c67',
        roughness: 0.9,
        metalness: 0.04,
      }),
    [stonePBR],
  );

  const specs = useMemo(() => {
    const rng = createSeededRandom(8241);
    const [px, py, pz] = SCENE_LAYOUT.pedestalPos;
    return Array.from({ length: COUNT }, (_, i) => {
      const a = (i / COUNT) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const r = 2.1 + rng() * 3.2;
      const x = px + Math.cos(a) * r;
      const z = pz + Math.sin(a) * r;
      const onDais = Math.hypot(x - px, z - pz) < 2.55;
      return {
        bx: x,
        by: (onDais ? py : 0.0) + 0.05,
        bz: z,
        sx: 0.55 + rng() * 0.95,
        sy: 0.35 + rng() * 0.65,
        sz: 0.55 + rng() * 0.9,
        rx: rng() * Math.PI,
        ry: rng() * Math.PI,
        rz: rng() * Math.PI,
        maxLift: 0.55 + rng() * 1.65,
        phase: rng() * Math.PI * 2,
      };
    });
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const timeRef = useRef(0);

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  useFrame((_state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    const vib = THREE.MathUtils.clamp(awakeningRef.current.stoneVibrate, 0, 1);
    const lift = THREE.MathUtils.clamp(awakeningRef.current.debrisLift, 0, 1);

    for (let i = 0; i < COUNT; i++) {
      const s = specs[i];
      const jitterX = vib > 0.01 ? Math.sin(t * 36 + s.phase) * 0.018 * vib : 0;
      const jitterZ = vib > 0.01 ? Math.cos(t * 41 + s.phase) * 0.018 * vib : 0;
      const floatBob = lift > 0.02 ? Math.sin(t * 1.85 + s.phase) * 0.075 * lift : 0;
      dummy.position.set(s.bx + jitterX, s.by + lift * s.maxLift + floatBob, s.bz + jitterZ);
      dummy.rotation.set(
        s.rx + lift * (t * 0.45 + s.phase),
        s.ry + lift * (t * 0.32),
        s.rz + lift * 0.5,
      );
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={meshRef} args={[geo, mat, COUNT]} castShadow receiveShadow name="levitating_temple_debris" />;
}
