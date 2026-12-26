import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';
import { AwakeningState } from '../config/astraConfig';
import { createEnergyTrailMaterial } from '../shaders/divineEnergyShader';
import { createSeededRandom } from '../utils/webgl';

interface EnergyTrailsProps {
  awakeningRef?: React.MutableRefObject<AwakeningState>;
}

/**
 * Replaces the artificial DNA helix spirals with subtle organic wisps of golden energy
 * and occasional unpredictable faint lightning arcs skimming near DIVYADHANU's limbs.
 */
export function EnergyTrails({ awakeningRef }: EnergyTrailsProps) {
  const groupRef = useRef<THREE.Group>(null);
  const arcRef = useRef<THREE.Line>(null);

  const trailData = useMemo(() => {
    const rng = createSeededRandom(3191);
    return Array.from({ length: 4 }, (_, i) => {
      const pts: THREE.Vector3[] = [];
      const baseR = 0.34 + i * 0.14;
      const startY = -0.68 + rng() * 0.36;
      const spanY = 0.72 + rng() * 0.68;
      const angleStart = rng() * Math.PI * 2;
      const angleSweep = (i % 2 === 0 ? 1 : -1) * (1.2 + rng() * 1.1);
      for (let s = 0; s <= 16; s++) {
        const t = s / 16;
        const a = angleStart + t * angleSweep + Math.sin(t * Math.PI * 2) * 0.22;
        const r = baseR + Math.sin(t * Math.PI) * (0.08 + rng() * 0.12);
        pts.push(new THREE.Vector3(Math.cos(a) * r, startY + t * spanY, Math.sin(a) * r * 0.65));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 28, 0.0045 + i * 0.001, 5, false);
      const mat = createEnergyTrailMaterial(i * 1.9 + 0.4);
      return { geo, mat };
    });
  }, []);

  // Occasional ephemeral jagged energy arc near the weapon limbs
  const arcLineObj = useMemo(() => {
    const positions = new Float32Array(12 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#ffdf8c',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Line(geo, mat);
  }, []);

  useEffect(() => {
    return () => {
      trailData.forEach(({ geo, mat }) => {
        geo.dispose();
        mat.dispose();
      });
      arcLineObj.geometry.dispose();
      (arcLineObj.material as THREE.LineBasicMaterial).dispose();
    };
  }, [trailData, arcLineObj]);

  const timeRef = useRef(0);
  const arcTimerRef = useRef(2.4);
  const arcLifeRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0;
    timeRef.current += dt;
    const t = timeRef.current;

    const aw = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.limbEnergy, 0, 1) : 0;
    const rise = awakeningRef ? THREE.MathUtils.clamp(awakeningRef.current.bowRise, 0, 1) : 0;

    if (groupRef.current) {
      groupRef.current.position.y = SCENE_LAYOUT.bowBaseY + rise * 0.2;
      groupRef.current.rotation.y = Math.sin(t * 0.14) * 0.35;
    }

    for (let i = 0; i < trailData.length; i++) {
      const m = trailData[i].mat;
      m.uniforms.uTime.value = t * (0.9 + aw * 1.1);
      m.uniforms.uIntensity.value = 0.72 + aw * 1.35;
    }

    // Trigger occasional crackling golden micro-arc between grip and random limb point
    arcTimerRef.current -= dt * (1 + aw * 2.8);
    const arcMat = arcLineObj.material as THREE.LineBasicMaterial;
    if (arcTimerRef.current <= 0) {
      arcTimerRef.current = 1.6 + ((Math.sin(t * 17.7) * 0.5 + 0.5) * 2.6);
      arcLifeRef.current = 0.14 + aw * 0.08;
      const attr = arcLineObj.geometry.attributes.position as THREE.BufferAttribute;
      const sign = Math.sin(t * 23.3) > 0 ? 1 : -1;
      for (let i = 0; i < 12; i++) {
        const f = i / 11;
        const jx = (Math.sin(t * 47 + i * 7.1) * 0.045) * Math.sin(f * Math.PI);
        const jz = (Math.cos(t * 53 + i * 5.7) * 0.04) * Math.sin(f * Math.PI);
        attr.setXYZ(
          i,
          THREE.MathUtils.lerp(-0.05, 0.18, f) + jx,
          sign * f * (0.58 + (Math.sin(t * 9.1) * 0.5 + 0.5) * 0.28),
          jz,
        );
      }
      attr.needsUpdate = true;
    }

    if (arcLifeRef.current > 0) {
      arcLifeRef.current -= dt;
      arcMat.opacity = Math.max(0, (arcLifeRef.current / 0.18) * (0.45 + aw * 0.45));
    } else {
      arcMat.opacity = 0;
    }
  });

  const [px, , pz] = SCENE_LAYOUT.pedestalPos;

  return (
    <group ref={groupRef} position={[px, SCENE_LAYOUT.bowBaseY, pz]} name="organic_energy_trails">
      {trailData.map((tr, idx) => (
        <mesh key={idx} geometry={tr.geo} material={tr.mat} />
      ))}
      <primitive ref={arcRef} object={arcLineObj} />
    </group>
  );
}
