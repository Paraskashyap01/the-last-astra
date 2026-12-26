import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { createMandalaMaterial } from '../shaders/mandalaShader';

interface SacredMandalaProps {
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}

/**
 * Dual-layer sacred mandala beneath DIVYADHANU's octagonal altar:
 * - Physical stone-engraved recessed grooves illuminated sequentially
 * - Delicate counter-rotating translucent golden projection floating just above
 */
export function SacredMandala({ awakeningRef }: SacredMandalaProps) {
  const engravedMat = useMemo(() => createMandalaMaterial(false), []);
  const projMat = useMemo(() => createMandalaMaterial(true), []);
  const timeRef = useRef(0);

  useEffect(() => {
    return () => {
      engravedMat.dispose();
      projMat.dispose();
    };
  }, [engravedMat, projMat]);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;
    const aw = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.mandalaGlow, 0, 1) : 0;
    const detached = Boolean(awakeningRef?.current.bowDetached);

    engravedMat.uniforms.uTime.value = t;
    engravedMat.uniforms.uAwakening.value = aw;
    engravedMat.uniforms.uIntensity.value = detached ? 0.38 + aw * 0.45 : 0.9 + aw * 1.4;

    projMat.uniforms.uTime.value = t * (detached ? 0.45 : 1 + aw * 0.9);
    projMat.uniforms.uAwakening.value = aw;
    projMat.uniforms.uIntensity.value = detached ? 0.22 + aw * 0.32 : 0.72 + aw * 1.3;
  });

  const [px, py, pz] = SCENE_LAYOUT.pedestalPos;

  return (
    <group name="sacred_mandala">
      {/* Physically engraved stone mandala flush on the sanctum dais */}
      <mesh
        material={engravedMat}
        position={[px, py + 0.012, pz]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[4.15, 4.15]} />
      </mesh>
      {/* Subtle counter-rotating golden projection floating cleanly above stone carving */}
      <mesh
        material={projMat}
        position={[px, py + 0.042, pz]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[4.05, 4.05]} />
      </mesh>
    </group>
  );
}
