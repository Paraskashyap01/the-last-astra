import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';

interface EnergyShockwaveProps {
  awakeningRef: React.MutableRefObject<AwakeningState>;
}

/**
 * Awakening cinematic expanding shockwave effects:
 * - Circular golden floor energy ring expanding across the temple dais (4-6s)
 * - Controlled golden radial shockwave pulse released from DIVYADHANU's crystal (6-8s)
 */
export function EnergyShockwave({ awakeningRef }: EnergyShockwaveProps) {
  const floorRingRef = useRef<THREE.Mesh>(null);
  const waveSphereRef = useRef<THREE.Mesh>(null);
  const burstLightRef = useRef<THREE.PointLight>(null);

  const floorRingMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f7c860',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const waveMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffe4a0',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      floorRingMat.dispose();
      waveMat.dispose();
    };
  }, [floorRingMat, waveMat]);

  useFrame(() => {
    const st = awakeningRef.current;

    if (floorRingRef.current) {
      const p = THREE.MathUtils.clamp(st.floorPulse, 0, 1);
      if (p > 0.001 && p < 0.999) {
        floorRingRef.current.visible = true;
        const scale = 0.6 + p * 8.2;
        floorRingRef.current.scale.set(scale, scale, 1);
        floorRingMat.opacity = Math.sin(p * Math.PI) * 0.72;
      } else {
        floorRingRef.current.visible = false;
        floorRingMat.opacity = 0;
      }
    }

    if (waveSphereRef.current) {
      const s = THREE.MathUtils.clamp(st.shockwave, 0, 1);
      if (s > 0.001 && s < 0.999) {
        waveSphereRef.current.visible = true;
        const rad = 0.35 + s * 10.5;
        waveSphereRef.current.scale.setScalar(rad);
        waveMat.opacity = Math.pow(Math.max(0, 1 - s), 1.8) * 0.24;
      } else {
        waveSphereRef.current.visible = false;
        waveMat.opacity = 0;
      }
    }

    if (burstLightRef.current) {
      const s = THREE.MathUtils.clamp(st.shockwave, 0, 1);
      burstLightRef.current.intensity =
        s > 0.001 ? Math.sin(Math.min(1, s * 1.4) * Math.PI) * 32.0 : 0;
    }
  });

  const [px, py, pz] = SCENE_LAYOUT.pedestalPos;

  return (
    <group name="energy_shockwave">
      <mesh
        ref={floorRingRef}
        material={floorRingMat}
        position={[px, py + 0.055, pz]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.88, 1.0, 64]} />
      </mesh>
      <mesh
        ref={waveSphereRef}
        material={waveMat}
        position={[px, SCENE_LAYOUT.bowBaseY + 0.2, pz]}
        visible={false}
      >
        <ringGeometry args={[0.92, 1.0, 64]} />
      </mesh>
      <pointLight
        ref={burstLightRef}
        position={[px, SCENE_LAYOUT.bowBaseY + 0.15, pz + 0.2]}
        color="#ffcf70"
        intensity={0}
        distance={26}
        decay={2}
      />
    </group>
  );
}
