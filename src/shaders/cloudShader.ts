import * as THREE from 'three';

export function createCloudLayerMaterial(seed = 0, opacity = 0.5): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uColorShadow: { value: new THREE.Color('#273146') },
      uColorMid: { value: new THREE.Color('#4a556a') },
      uColorRim: { value: new THREE.Color('#c8a78b') },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform vec3 uColorShadow;
      uniform vec3 uColorMid;
      uniform vec3 uColorRim;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.08 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float edgeX = smoothstep(0.0, 0.24, uv.x) * smoothstep(1.0, 0.76, uv.x);
        float edgeY = smoothstep(0.0, 0.42, uv.y) * smoothstep(1.0, 0.58, uv.y);

        vec2 p = vec2(uv.x * 3.6 + uTime * 0.015 + uSeed, uv.y * 2.0 + uSeed * 0.4);
        float n = fbm(p);
        float n2 = fbm(p * 1.9 - vec2(uTime * 0.01, 0.0));
        float cloud = smoothstep(0.32, 0.8, n * 0.62 + n2 * 0.38);

        float topLight = smoothstep(0.28, 0.85, uv.y) * (0.45 + 0.55 * n);
        vec3 col = mix(uColorShadow, uColorMid, smoothstep(0.2, 0.7, uv.y));
        col = mix(col, uColorRim, topLight * 0.52 * smoothstep(0.85, 0.15, abs(uv.x - 0.42)));

        float alpha = cloud * edgeX * edgeY * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
