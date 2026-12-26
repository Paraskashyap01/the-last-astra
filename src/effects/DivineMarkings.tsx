import * as THREE from 'three';
import { MARKINGS_STATE_INTENSITY, MarkingsIntensityState } from '../config/WeaponSocketOffsets';

export interface DivineMarkingsHandle {
  mesh: THREE.SkinnedMesh;
  material: THREE.ShaderMaterial;
  /** Progress 0..1 spreading from wrist toward elbow */
  setProgress: (progress: number) => void;
  /** Intensity state (DORMANT / ACTIVE / CHARGING / ULTIMATE) or explicit override */
  setIntensity: (intensity: number) => void;
  setState: (state: MarkingsIntensityState) => void;
  setTime: (time: number) => void;
  dispose: () => void;
}

const VERT_SHADER = /* glsl */ `
  attribute vec2 aArmCoord;
  attribute float aArmMask;
  varying vec2 vArmCoord;
  varying float vArmMask;

  #include <common>
  #include <skinning_pars_vertex>

  void main() {
    vArmCoord = aArmCoord;
    vArmMask = aArmMask;

    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinnormal_vertex>

    // Offset microscopically along skin normal so additive markings never z-fight Veer's skin
    transformed += objectNormal * (0.0022 * aArmMask);

    #include <skinning_vertex>
    #include <project_vertex>
  }
`;

const FRAG_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uIntensity;
  varying vec2 vArmCoord;
  varying float vArmMask;

  void main() {
    if (vArmMask < 0.08) discard;

    float u = vArmCoord.x; // 0 = wrist, 1 = elbow
    float v = vArmCoord.y; // wrap angle 0..1 around forearm

    // Progressive reveal spreading smoothly from wrist toward elbow
    float revealEdge = smoothstep(uProgress + 0.08, uProgress - 0.06, u);
    if (revealEdge <= 0.01) discard;

    // Sacred geometry patterns: lotus petals, solar rays, diamond bands (NO fake Sanskrit text)
    float angle = v * 6.2831853;

    // 1. Twin wrist & mid-forearm sacred collar rings
    float wristRing = smoothstep(0.032, 0.008, abs(u - 0.09));
    float midRing = smoothstep(0.025, 0.006, abs(u - 0.50));
    float elbowRing = smoothstep(0.028, 0.007, abs(u - 0.87));

    // 2. Six lotus petal arches radiating upward from wrist ring
    float petalPhase = abs(fract(v * 6.0) - 0.5) * 2.0;
    float petalArch = abs((u - 0.09) - (0.14 + (1.0 - petalPhase) * 0.22));
    float lotus = smoothstep(0.022, 0.005, petalArch) * smoothstep(0.08, 0.14, u) * smoothstep(0.54, 0.44, u);

    // 3. Solar chevron lattice along upper forearm
    float latticeA = abs(fract(v * 8.0 + u * 3.0) - 0.5);
    float latticeB = abs(fract(v * 8.0 - u * 3.0) - 0.5);
    float lattice = (smoothstep(0.075, 0.018, latticeA) + smoothstep(0.075, 0.018, latticeB))
      * smoothstep(0.46, 0.56, u) * smoothstep(0.92, 0.82, u);

    // 4. Central spine line connecting wrist solar seal to elbow
    float spine = smoothstep(0.08, 0.015, abs(sin(angle * 3.0))) * smoothstep(0.08, 0.2, u) * smoothstep(0.92, 0.78, u) * 0.65;

    // 5. Delicate dotted solar beads between petals
    float bead = smoothstep(0.14, 0.03, length(vec2((u - 0.68) * 3.2, (fract(v * 6.0) - 0.5) * 1.1)));

    float pattern = max(max(wristRing, midRing), max(elbowRing, max(lotus, max(lattice * 0.72, max(spine, bead)))));
    if (pattern < 0.02) discard;

    // Flowing subtle solar pulse along forearm
    float pulse = 0.78 + 0.22 * sin(uTime * 2.6 - u * 9.0);
    // Bright traveling leading edge while spreading
    float edgeHighlight = exp(-pow(max(0.0, abs(u - uProgress) * 9.5), 2.0)) * step(uProgress, 0.99);

    vec3 deepGold = vec3(0.94, 0.64, 0.18);
    vec3 hotGold = vec3(1.0, 0.92, 0.62);
    vec3 col = mix(deepGold, hotGold, clamp(pattern * 0.65 + edgeHighlight * 0.85, 0.0, 1.0));

    float alpha = pattern * vArmMask * revealEdge * (0.45 + uIntensity * 0.65) * pulse + edgeHighlight * pattern * vArmMask * 0.5;
    gl_FragColor = vec4(col * (1.2 + uIntensity * 1.65 + edgeHighlight * 1.4), clamp(alpha, 0.0, 1.0));
  }
`;

const _tmpV = new THREE.Vector3();
const _wristPos = new THREE.Vector3();
const _elbowPos = new THREE.Vector3();
const _armAxis = new THREE.Vector3();
const _armRefU = new THREE.Vector3();
const _armRefV = new THREE.Vector3();
const _toVert = new THREE.Vector3();

/**
 * Builds a deformation-compatible SkinnedMesh sharing Veer_Body's exact Skeleton & skinWeights
 * so glowing golden geometric markings wrap seamlessly around Veer's right forearm and bend
 * identically with every animation frame (never floating or detaching).
 */
export function attachDivineMarkingsToVeer(root: THREE.Object3D): DivineMarkingsHandle | null {
  root.updateMatrixWorld(true);

  let bodyMesh: THREE.SkinnedMesh | null = null;
  root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh && obj.name === 'Veer_Body') {
      bodyMesh = obj as THREE.SkinnedMesh;
    }
  });
  if (!bodyMesh) return null;

  const bm = bodyMesh as THREE.SkinnedMesh;
  const skeleton = bm.skeleton;
  if (!skeleton) return null;

  const lowerIdx = skeleton.bones.findIndex((b) => b.name === 'lowerarm_r');
  const handIdx = skeleton.bones.findIndex((b) => b.name === 'hand_r');
  if (lowerIdx < 0 || handIdx < 0) return null;

  // Compute bind-pose wrist & elbow coordinates in Veer_Body local space
  const invBody = new THREE.Matrix4().copy(bm.bindMatrix).invert();
  const invLowerBind = skeleton.boneInverses[lowerIdx];
  const invHandBind = skeleton.boneInverses[handIdx];

  _elbowPos.setFromMatrixPosition(new THREE.Matrix4().copy(invLowerBind).invert());
  _wristPos.setFromMatrixPosition(new THREE.Matrix4().copy(invHandBind).invert());
  _elbowPos.applyMatrix4(invBody);
  _wristPos.applyMatrix4(invBody);

  _armAxis.subVectors(_elbowPos, _wristPos);
  const armLen = Math.max(0.05, _armAxis.length());
  _armAxis.multiplyScalar(1 / armLen);

  // Orthonormal frame around the forearm axis
  const upHint = Math.abs(_armAxis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  _armRefU.crossVectors(_armAxis, upHint).normalize();
  _armRefV.crossVectors(_armAxis, _armRefU).normalize();

  const srcGeo = bm.geometry;
  const posAttr = srcGeo.attributes.position as THREE.BufferAttribute;
  const skinIdxAttr = srcGeo.attributes.skinIndex as THREE.BufferAttribute;
  const skinWtAttr = srcGeo.attributes.skinWeight as THREE.BufferAttribute;
  if (!posAttr || !skinIdxAttr || !skinWtAttr) return null;

  const count = posAttr.count;
  const armCoord = new Float32Array(count * 2);
  const armMask = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    let lowerW = 0;
    let handW = 0;
    for (let k = 0; k < 4; k++) {
      const idx = skinIdxAttr.getComponent(i, k);
      const w = skinWtAttr.getComponent(i, k);
      if (idx === lowerIdx) lowerW += w;
      else if (idx === handIdx) handW += w;
    }

    _tmpV.fromBufferAttribute(posAttr, i);
    _toVert.subVectors(_tmpV, _wristPos);
    const proj = _toVert.dot(_armAxis) / armLen; // 0 wrist, 1 elbow
    const radialU = _toVert.dot(_armRefU);
    const radialV = _toVert.dot(_armRefV);
    const radialDist = Math.hypot(radialU, radialV);
    const theta = (Math.atan2(radialV, radialU) + Math.PI) / (Math.PI * 2);

    armCoord[i * 2] = THREE.MathUtils.clamp(proj, 0, 1);
    armCoord[i * 2 + 1] = theta;

    // Mask cleanly onto forearm skin (exclude hand palm/fingers & upper arm above elbow)
    const weightGate = THREE.MathUtils.smoothstep(lowerW, 0.18, 0.62) * (1 - THREE.MathUtils.smoothstep(handW, 0.4, 0.85));
    const spanGate =
      THREE.MathUtils.smoothstep(proj, -0.02, 0.08) *
      (1 - THREE.MathUtils.smoothstep(proj, 0.90, 1.04)) *
      (1 - THREE.MathUtils.smoothstep(radialDist, 0.095, 0.14));

    armMask[i] = weightGate * spanGate;
  }

  const overlayGeo = srcGeo.clone();
  overlayGeo.setAttribute('aArmCoord', new THREE.BufferAttribute(armCoord, 2));
  overlayGeo.setAttribute('aArmMask', new THREE.BufferAttribute(armMask, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntensity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const overlayMesh = new THREE.SkinnedMesh(overlayGeo, material);
  overlayMesh.name = 'Veer_DivineMarkings';
  overlayMesh.frustumCulled = false;
  overlayMesh.renderOrder = 3;
  overlayMesh.position.copy(bm.position);
  overlayMesh.quaternion.copy(bm.quaternion);
  overlayMesh.scale.copy(bm.scale);

  // Attach cleanly alongside Veer_Body so matrixWorld & skeleton bind identically
  const parent = bm.parent ?? root;
  parent.add(overlayMesh);
  overlayMesh.bind(skeleton, bm.bindMatrix.clone());

  const handle: DivineMarkingsHandle = {
    mesh: overlayMesh,
    material,
    setProgress: (progress) => {
      material.uniforms.uProgress.value = THREE.MathUtils.clamp(progress, 0, 1);
      overlayMesh.visible = progress > 0.005 || material.uniforms.uIntensity.value > 0.01;
    },
    setIntensity: (intensity) => {
      material.uniforms.uIntensity.value = Math.max(0, intensity);
      overlayMesh.visible = material.uniforms.uProgress.value > 0.005 || intensity > 0.01;
    },
    setState: (state) => {
      material.uniforms.uIntensity.value = MARKINGS_STATE_INTENSITY[state];
      if (state === 'DORMANT') material.uniforms.uProgress.value = 1;
      overlayMesh.visible = true;
    },
    setTime: (time) => {
      material.uniforms.uTime.value = time;
    },
    dispose: () => {
      overlayMesh.parent?.remove(overlayMesh);
      overlayGeo.dispose();
      material.dispose();
    },
  };

  overlayMesh.visible = false;
  return handle;
}
