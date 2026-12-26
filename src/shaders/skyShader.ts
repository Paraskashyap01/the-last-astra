import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';

/**
 * High-altitude Himalayan twilight sky dome:
 * Rich desaturated slate-blue zenith blending into a cool misty mid-sky
 * and a restrained warm-pale muted sunset horizon (never flat orange).
 */
export function createSkyMaterial(): THREE.ShaderMaterial {
  const sunDir = new THREE.Vector3(...SCENE_LAYOUT.sunDirection).normalize();

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir },
      uZenithColor: { value: new THREE.Color('#0e172a') },
      uMidSkyColor: { value: new THREE.Color('#25344f') },
      uHorizonCool: { value: new THREE.Color('#5a677e') },
      uHorizonWarm: { value: new THREE.Color('#d2a47d') },
      uSunGlowColor: { value: new THREE.Color('#f5d7b0') },
      uValleyColor: { value: new THREE.Color('#1d2535') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonCool;
      uniform vec3 uHorizonWarm;
      uniform vec3 uSunGlowColor;
      uniform vec3 uValleyColor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.06;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = dir.y;
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);

        // Smooth blue-grey Himalayan altitude gradient
        vec3 sky = mix(uValleyColor, uHorizonCool, smoothstep(-0.14, 0.05, elev));
        sky = mix(sky, uMidSkyColor, smoothstep(0.04, 0.28, elev));
        sky = mix(sky, uZenithColor, smoothstep(0.22, 0.72, elev));

        // Pale warm sunset horizon ribbon concentrated gently around the solar azimuth
        float hBandArg = (elev - 0.035) * 9.5;
        float horizonBand = exp(-(hBandArg * hBandArg));
        float safeSunDot = max(sunDot, 0.0001);
        float azimuthMask = pow(safeSunDot, 1.8) * 0.85 + 0.15;
        sky = mix(sky, uHorizonWarm, horizonBand * azimuthMask * 0.72);

        // Soft Mie aureole & restrained sunset disc
        float halo = pow(safeSunDot, 14.0) * smoothstep(-0.08, 0.06, elev) * 0.36;
        float disc = smoothstep(0.9985, 0.9996, sunDot) * 1.1;
        sky += uSunGlowColor * (halo + disc);

        // Moody approaching Himalayan storm clouds broken by golden sunlight
        if (elev > 0.02) {
          vec2 cUv = dir.xz / (elev + 0.18) * 0.72 + vec2(uTime * 0.0055, uTime * 0.0018);
          float c1 = fbm(cUv * 1.45);
          float c2 = fbm(cUv * 3.1 - vec2(uTime * 0.004, 0.0));
          float stormDeck = smoothstep(0.42, 0.82, c1 * 0.68 + c2 * 0.32);
          float fade = smoothstep(0.02, 0.14, elev) * smoothstep(0.84, 0.22, elev);
          float breakRim = smoothstep(0.36, 0.56, stormDeck) * (1.0 - smoothstep(0.56, 0.78, stormDeck));
          vec3 cloudShadow = vec3(0.14, 0.18, 0.28);
          vec3 cloudMid = vec3(0.24, 0.29, 0.40);
          vec3 cloudLit = vec3(0.88, 0.66, 0.48);
          vec3 cloudCol = mix(cloudShadow, cloudMid, smoothstep(0.42, 0.72, c2));
          cloudCol = mix(cloudCol, cloudLit, pow(safeSunDot, 1.5) * (0.48 + breakRim * 0.72));
          sky = mix(sky, cloudCol, stormDeck * fade * 0.58);
        }

        // Subtle stars high in the deep blue zenith
        if (elev > 0.3) {
          vec2 sUv = floor(dir.xz / max(elev, 0.2) * 150.0);
          float star = hash(sUv);
          float starMask = smoothstep(0.997, 0.9994, star) * smoothstep(0.3, 0.68, elev) * (1.0 - sunDot * 0.85);
          sky += vec3(0.82, 0.88, 0.98) * starMask * 0.42;
        }

        // Keep left side darker and calmer for menu text contrast
        float leftDark = smoothstep(0.1, -0.7, dir.x) * smoothstep(0.55, -0.1, elev);
        sky *= mix(1.0, 0.72, leftDark * 0.42);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}
