import * as THREE from 'three';

export function createGroundFogMaterial(color = '#2c3042', opacity = 0.26): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uWarmColor: { value: new THREE.Color('#7c5a44') },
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
      uniform vec3 uColor;
      uniform vec3 uWarmColor;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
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
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.1;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float radial = 1.0 - smoothstep(0.18, 0.5, length(vUv - 0.5));
        float n = fbm(vUv * 4.5 + vec2(uTime * 0.045, -uTime * 0.018));
        float n2 = fbm(vUv * 7.2 - vec2(uTime * 0.032, uTime * 0.02));
        float mist = smoothstep(0.28, 0.78, n * 0.6 + n2 * 0.4);
        vec3 col = mix(uColor, uWarmColor, smoothstep(0.3, 0.8, vUv.x) * 0.35);
        float alpha = radial * mist * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
