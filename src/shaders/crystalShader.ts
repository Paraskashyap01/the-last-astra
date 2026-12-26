import * as THREE from 'three';

/**
 * Translucent amber faceted crystal shader for DIVYADHANU's central heartstone.
 * Renders a deep golden-amber outer refraction shell with bright swirling inner
 * energy veins, sharp Fresnel facet glints, and controlled bloom response.
 */
export function createCrystalOuterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uDeepAmber: { value: new THREE.Color('#6b3208') },
      uMidAmber: { value: new THREE.Color('#e89422') },
      uCoreGold: { value: new THREE.Color('#fff0ba') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      uniform vec3 uDeepAmber;
      uniform vec3 uMidAmber;
      uniform vec3 uCoreGold;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      float hash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }

      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        float n000 = hash(i + vec3(0,0,0));
        float n100 = hash(i + vec3(1,0,0));
        float n010 = hash(i + vec3(0,1,0));
        float n110 = hash(i + vec3(1,1,0));
        float n001 = hash(i + vec3(0,0,1));
        float n101 = hash(i + vec3(1,0,1));
        float n011 = hash(i + vec3(0,1,1));
        float n111 = hash(i + vec3(1,1,1));
        return mix(
          mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
          mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
          u.z
        );
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnelBase = max(1.0 - ndv, 0.0);
        float fresnel = fresnelBase * fresnelBase * pow(max(fresnelBase, 0.0001), 0.7);

        // Swirling internal energy veins trapped beneath faceted amber crystal
        vec3 q = vLocalPos * 12.0 + vec3(0.0, -uTime * (0.9 + uSurge * 1.4), uTime * 0.45);
        float vein = noise(q) * 0.65 + noise(q * 2.1 - vec3(uTime * 0.6)) * 0.35;
        float coreCenter = smoothstep(0.14, 0.0, length(vLocalPos));

        float pulse = 0.78 + 0.22 * sin(uTime * (2.1 + uSurge * 3.0));
        float internalGlow = (coreCenter * 1.15 + smoothstep(0.5, 0.88, vein) * 0.65) * pulse;

        vec3 baseCol = mix(uDeepAmber, uMidAmber, clamp(ndv * 0.65 + vein * 0.55, 0.0, 1.0));
        vec3 col = mix(baseCol, uCoreGold, clamp(internalGlow * (0.65 + uSurge * 0.8), 0.0, 1.0));
        col += vec3(1.0, 0.84, 0.46) * fresnel * (0.75 + uSurge * 0.65);

        // Crisp facet specular glint catching key sun from upper-left
        vec3 L = normalize(vec3(-0.35, 0.62, 0.7));
        vec3 H = normalize(L + V);
        float specBase = max(dot(N, H), 0.0);
        float spec = pow(max(specBase, 0.0001), 38.0);
        col += vec3(1.0, 0.96, 0.85) * spec * 1.45;

        float brightness = 1.0 + uSurge * 1.35;
        gl_FragColor = vec4(col * brightness, clamp(0.76 + fresnel * 0.2 + coreCenter * 0.15, 0.0, 0.96));
      }
    `,
  });
}

/** Bright small pulsing inner crystal heart shader */
export function createCrystalCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float ndv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        float pulse = 0.84 + 0.16 * sin(uTime * 3.1);
        float intensity = ndv * (1.2 + uSurge * 1.9) * pulse;
        vec3 col = mix(vec3(1.0, 0.68, 0.18), vec3(1.0, 0.96, 0.84), clamp(ndv, 0.0, 1.0));
        gl_FragColor = vec4(col * intensity, clamp(ndv * 0.92, 0.0, 0.98));
      }
    `,
  });
}
