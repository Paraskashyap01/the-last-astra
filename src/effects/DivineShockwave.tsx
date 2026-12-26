import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getGlowParticleTexture } from '../utils/textures';

interface DivineShockwaveProps {
  shockwaveRef: React.MutableRefObject<{
    active: boolean;
    progress: number; // 0..1
    origin: THREE.Vector3;
    reducedFlash: boolean;
  }>;
}

const SPARK_COUNT = 64;

/**
 * Shot 7 expanding golden divine shockwave centered at Veer's feet:
 * - Translucent expanding floor energy ring
 * - Ground-level displaced dust/spark particles
 * - Brief controlled radial golden light pulse (respects reducedFlash)
 */
export function DivineShockwave({ shockwaveRef }: DivineShockwaveProps) {
  const ringRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const sparksRef = useRef<THREE.Points>(null);
  const glowTex = useMemo(() => getGlowParticleTexture(), []);

  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffd473',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const ringInnerMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fff4cf',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const { sparkGeo, sparkMeta } = useMemo(() => {
    const pos = new Float32Array(SPARK_COUNT * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const meta = Array.from({ length: SPARK_COUNT }, (_, i) => {
      const a = (i / SPARK_COUNT) * Math.PI * 2 + (Math.sin(i * 17.3) * 0.1);
      return {
        dx: Math.cos(a),
        dz: Math.sin(a),
        spd: 0.72 + ((i * 7) % 11) * 0.06,
        lift: 0.25 + ((i * 13) % 9) * 0.12,
      };
    });
    return { sparkGeo: geo, sparkMeta: meta };
  }, []);

  useEffect(() => {
    return () => {
      ringMat.dispose();
      ringInnerMat.dispose();
      sparkGeo.dispose();
    };
  }, [ringMat, ringInnerMat, sparkGeo]);

  useFrame(() => {
    const sw = shockwaveRef.current;
    const p = THREE.MathUtils.clamp(sw.progress, 0, 1);
    const visible = sw.active && p > 0.001 && p < 0.999;

    if (ringRef.current) {
      ringRef.current.visible = visible;
      if (visible) {
        const rad = 0.35 + Math.pow(p, 0.72) * 14.5;
        ringRef.current.position.set(sw.origin.x, sw.origin.y + 0.1, sw.origin.z);
        ringRef.current.scale.set(rad, rad, 1);
        ringMat.opacity = Math.sin(p * Math.PI) * (sw.reducedFlash ? 0.36 : 0.78);
      }
    }

    if (ringInnerRef.current) {
      ringInnerRef.current.visible = visible;
      if (visible) {
        const rad = 0.25 + Math.pow(p, 0.8) * 11.2;
        ringInnerRef.current.position.set(sw.origin.x, sw.origin.y + 0.16, sw.origin.z);
        ringInnerRef.current.scale.set(rad, rad, 1);
        ringInnerMat.opacity = Math.max(0, 1 - p * 1.45) * (sw.reducedFlash ? 0.25 : 0.56);
      }
    }

    if (sparksRef.current) {
      sparksRef.current.visible = visible;
      if (visible) {
        const attr = sparksRef.current.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < SPARK_COUNT; i++) {
          const m = sparkMeta[i];
          const r = 0.4 + Math.pow(p, 0.7) * 12.5 * m.spd;
          const y = sw.origin.y + 0.12 + Math.sin(p * Math.PI) * m.lift * 1.65;
          attr.setXYZ(i, sw.origin.x + m.dx * r, y, sw.origin.z + m.dz * r);
        }
        attr.needsUpdate = true;
      }
    }

    if (lightRef.current) {
      const peak = sw.reducedFlash ? 11.0 : 28.0;
      lightRef.current.position.set(sw.origin.x, sw.origin.y + 1.4, sw.origin.z);
      lightRef.current.intensity = visible ? Math.sin(Math.min(1, p * 1.35) * Math.PI) * peak : 0;
    }
  });

  return (
    <group name="divine_acquisition_shockwave">
      <mesh ref={ringRef} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.84, 1.0, 64]} />
      </mesh>
      <mesh ref={ringInnerRef} material={ringInnerMat} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.91, 1.0, 64]} />
      </mesh>
      <points ref={sparksRef} geometry={sparkGeo} visible={false} frustumCulled={false}>
        <pointsMaterial
          map={glowTex}
          size={0.14}
          color="#ffe093"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
      <pointLight ref={lightRef} color="#ffcf6e" intensity={0} distance={26} decay={2} />
    </group>
  );
}
