import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../stores/gameStore';
import { FootIKDebugState } from './FootIK';
import { TraversalDebugState } from './TraversalSystem';

export interface CameraRayDebugState {
  origin: THREE.Vector3;
  end: THREE.Vector3;
  collided: boolean;
}

interface DebugVisualizerProps {
  getFootIKDebug: () => FootIKDebugState | null;
  traversalDebugRef: React.MutableRefObject<TraversalDebugState>;
  cameraRayDebugRef: React.MutableRefObject<CameraRayDebugState>;
}

/**
 * Lightweight optional F3 debug geometry visualizer (zero cost when toggles are OFF):
 * - Foot IK targets (green spheres) & ground rays (yellow lines)
 * - Traversal detection rays (cyan) & target landing marker (orange sphere)
 * - Camera collision ray (magenta)
 */
export function DebugVisualizer({
  getFootIKDebug,
  traversalDebugRef,
  cameraRayDebugRef,
}: DebugVisualizerProps) {
  const debugFootIK = useGameStore((s) => s.debugFootIK);
  const debugTraversal = useGameStore((s) => s.debugTraversal);
  const debugCameraRay = useGameStore((s) => s.debugCameraRay);

  const lTargetRef = useRef<THREE.Mesh>(null);
  const rTargetRef = useRef<THREE.Mesh>(null);
  const travDestRef = useRef<THREE.Mesh>(null);

  const { footLineGeo, travLineGeo, camLineGeo, sphereGeo } = useMemo(() => {
    const fl = new THREE.BufferGeometry();
    fl.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    const tl = new THREE.BufferGeometry();
    tl.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    const cl = new THREE.BufferGeometry();
    cl.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    return {
      footLineGeo: fl,
      travLineGeo: tl,
      camLineGeo: cl,
      sphereGeo: new THREE.SphereGeometry(0.08, 10, 8),
    };
  }, []);

  useEffect(() => {
    return () => {
      footLineGeo.dispose();
      travLineGeo.dispose();
      camLineGeo.dispose();
      sphereGeo.dispose();
    };
  }, [footLineGeo, travLineGeo, camLineGeo, sphereGeo]);

  useFrame(() => {
    if (debugFootIK) {
      const ik = getFootIKDebug();
      if (ik) {
        if (lTargetRef.current) lTargetRef.current.position.copy(ik.leftTarget);
        if (rTargetRef.current) rTargetRef.current.position.copy(ik.rightTarget);
        const attr = footLineGeo.attributes.position as THREE.BufferAttribute;
        attr.setXYZ(0, ik.leftRayOrigin.x, ik.leftRayOrigin.y, ik.leftRayOrigin.z);
        const lh = ik.leftRayHit ?? ik.leftTarget;
        attr.setXYZ(1, lh.x, lh.y, lh.z);
        attr.setXYZ(2, ik.rightRayOrigin.x, ik.rightRayOrigin.y, ik.rightRayOrigin.z);
        const rh = ik.rightRayHit ?? ik.rightTarget;
        attr.setXYZ(3, rh.x, rh.y, rh.z);
        attr.needsUpdate = true;
      }
    }

    if (debugTraversal) {
      const td = traversalDebugRef.current;
      const attr = travLineGeo.attributes.position as THREE.BufferAttribute;
      attr.setXYZ(0, td.waistOrigin.x, td.waistOrigin.y, td.waistOrigin.z);
      const wh = td.waistHit ?? td.waistOrigin;
      attr.setXYZ(1, wh.x, wh.y, wh.z);
      attr.setXYZ(2, td.downOrigin.x, td.downOrigin.y, td.downOrigin.z);
      const dh = td.downHit ?? td.downOrigin;
      attr.setXYZ(3, dh.x, dh.y, dh.z);
      attr.needsUpdate = true;
      if (travDestRef.current) {
        travDestRef.current.visible = Boolean(td.destination);
        if (td.destination) travDestRef.current.position.copy(td.destination);
      }
    }

    if (debugCameraRay) {
      const cd = cameraRayDebugRef.current;
      const attr = camLineGeo.attributes.position as THREE.BufferAttribute;
      attr.setXYZ(0, cd.origin.x, cd.origin.y, cd.origin.z);
      attr.setXYZ(1, cd.end.x, cd.end.y, cd.end.z);
      attr.needsUpdate = true;
    }
  });

  if (!debugFootIK && !debugTraversal && !debugCameraRay) return null;

  return (
    <group name="debug_visualizers">
      {debugFootIK && (
        <>
          <lineSegments geometry={footLineGeo}>
            <lineBasicMaterial color="#ffe066" />
          </lineSegments>
          <mesh ref={lTargetRef} geometry={sphereGeo}>
            <meshBasicMaterial color="#4dff88" />
          </mesh>
          <mesh ref={rTargetRef} geometry={sphereGeo}>
            <meshBasicMaterial color="#4dff88" />
          </mesh>
        </>
      )}

      {debugTraversal && (
        <>
          <lineSegments geometry={travLineGeo}>
            <lineBasicMaterial color="#4ce3ff" />
          </lineSegments>
          <mesh ref={travDestRef} geometry={sphereGeo} visible={false}>
            <meshBasicMaterial color="#ff9933" />
          </mesh>
        </>
      )}

      {debugCameraRay && (
        <lineSegments geometry={camLineGeo}>
          <lineBasicMaterial color="#ff4dff" />
        </lineSegments>
      )}
    </group>
  );
}
