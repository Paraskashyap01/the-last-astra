import * as THREE from 'three';
import { SCENE_LAYOUT } from '../config/sceneLayout';

/**
 * Custom GLSL shader for high-altitude Himalayan mountain ranges.
 * Samples real Poly Haven `cliff_side` rock albedo & normal textures blended with
 * slope-based snow accumulation, storm-broken sunset grazing highlights, and cool
 * desaturated blue-grey aerial perspective fading seamlessly into the horizon.
 */
export function createMountainMaterial(
  minHeight: number,
  maxHeight: number,
  hazeStrength: number,
  sunHighlightStrength = 0.85,
  rockAlbedo?: THREE.Texture,
  rockNormal?: THREE.Texture,
): THREE.ShaderMaterial {
  const sunDir = new THREE.Vector3(...SCENE_LAYOUT.sunDirection).normalize();

  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir },
      uMinHeight: { value: minHeight },
      uMaxHeight: { value: maxHeight },
      uHazeStrength: { value: hazeStrength },
      uSunStrength: { value: sunHighlightStrength },
      uHasRockMap: { value: rockAlbedo ? 1.0 : 0.0 },
      uRockMap: { value: rockAlbedo ?? null },
      uRockNormal: { value: rockNormal ?? null },
      uRockDark: { value: new THREE.Color('#1d2330') },
      uRockLight: { value: new THREE.Color('#3b4250') },
      uSnowShadow: { value: new THREE.Color('#6a7c99') },
      uSnowLit: { value: new THREE.Color('#ead4be') },
      uAerialColor: { value: new THREE.Color('#34435d') },
      uHorizonGlow: { value: new THREE.Color('#bd9576') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;
      varying vec2 vUv;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vLocalY = position.y;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uMinHeight;
      uniform float uMaxHeight;
      uniform float uHazeStrength;
      uniform float uSunStrength;
      uniform float uHasRockMap;
      uniform sampler2D uRockMap;
      uniform sampler2D uRockNormal;
      uniform vec3 uRockDark;
      uniform vec3 uRockLight;
      uniform vec3 uSnowShadow;
      uniform vec3 uSnowLit;
      uniform vec3 uAerialColor;
      uniform vec3 uHorizonGlow;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float dist = length(cameraPosition - vWorldPos);
        float elevNorm = clamp((vLocalY - uMinHeight) / max(uMaxHeight - uMinHeight, 1.0), 0.0, 1.0);

        // Stratified granite rock bands + real Poly Haven cliff_side texture projection
        float strata = noise(vec2(vWorldPos.x * 0.08, vLocalY * 0.42)) * 0.6
          + noise(vec2(vWorldPos.x * 0.24, vWorldPos.z * 0.14)) * 0.4;
        vec3 rock = mix(uRockDark, uRockLight, smoothstep(0.25, 0.78, strata) * 0.72 + elevNorm * 0.18);

        if (uHasRockMap > 0.5) {
          vec2 cliffUv = vec2(vWorldPos.x * 0.055 + vWorldPos.z * 0.025, vLocalY * 0.085);
          vec3 texCol = texture2D(uRockMap, cliffUv).rgb;
          vec3 texColFar = texture2D(uRockMap, cliffUv * 0.34).rgb;
          vec3 cliffAlbedo = mix(texCol, texColFar, 0.42);
          // Blend scanned cliff color softly with dark alpine slate tint
          rock = mix(rock, cliffAlbedo * vec3(0.72, 0.76, 0.86), 0.68);

          vec3 tN = texture2D(uRockNormal, cliffUv).xyz * 2.0 - 1.0;
          N = normalize(N + vec3(tN.x * 0.42, tN.y * 0.22, tN.x * 0.18));
        }

        // Natural snow lying on upper slopes & flatter ledges (steep cliff faces shed snow)
        float snowNoise = noise(vWorldPos.xz * 0.065) * 0.22 + noise(vWorldPos.xz * 0.22) * 0.09;
        float upFacing = smoothstep(0.42, 0.76, N.y + snowNoise * 0.32);
        float altitudeMask = smoothstep(0.24, 0.62, elevNorm + snowNoise * 0.52);
        float gullyDust = smoothstep(0.55, 0.88, elevNorm) * smoothstep(0.32, 0.68, strata);
        float snowMask = clamp(max(altitudeMask * (0.24 + 0.76 * upFacing), gullyDust * 0.48), 0.0, 1.0);

        // Directional storm-broken sunset illumination with cool sky fill
        float ndl = max(dot(N, L), 0.0);
        float wrap = smoothstep(-0.22, 0.92, dot(N, L));
        float rimBase = max(0.0, 1.0 - max(dot(N, V), 0.0));
        float rim = rimBase * rimBase * rimBase * smoothstep(-0.1, 0.5, dot(-V, L));

        vec3 litRock = rock * (0.44 + 0.58 * wrap) + vec3(0.46, 0.32, 0.21) * ndl * 0.38 * uSunStrength;
        vec3 litSnow = mix(uSnowShadow, uSnowLit, smoothstep(0.08, 0.76, ndl * 0.9 + wrap * 0.34) * uSunStrength);

        vec3 col = mix(litRock, litSnow, snowMask);
        col += vec3(0.76, 0.58, 0.44) * rim * 0.3 * uSunStrength;

        // Cool desaturated aerial perspective increasing with distance & dropping into valley mist
        float distFog = 1.0 - exp(-dist * 0.0112 * uHazeStrength);
        float valleyMist = smoothstep(0.35, 0.02, elevNorm) * 0.66;
        float fogAmt = clamp(max(distFog, valleyMist), 0.0, 0.93);

        float sunAzBase = max(dot(normalize(vWorldPos - cameraPosition), L), 0.0);
        float sunAz = sunAzBase * pow(max(sunAzBase, 0.0001), 1.4);
        vec3 hazeCol = mix(uAerialColor, uHorizonGlow, sunAz * 0.34);
        col = mix(col, hazeCol, fogAmt);

        // Subtle darkening behind left menu negative space
        float leftCalm = smoothstep(0.0, -45.0, vWorldPos.x);
        col *= mix(1.0, 0.78, leftCalm * 0.36);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Animated cascading distant Himalayan waterfall shader with falling foam ribbons,
 * subtle atmospheric fade, and glowing mist plume at the plunge base.
 */
export function createWaterfallMaterial(seed = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uFogColor: { value: new THREE.Color('#34435d') },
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
      uniform vec3 uFogColor;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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

      void main() {
        vec2 uv = vUv;
        float t = uTime + uSeed * 7.3;

        // Fast downward scrolling foam streaks
        float s1 = noise(vec2(uv.x * 16.0, uv.y * 4.5 + t * 2.1));
        float s2 = noise(vec2(uv.x * 28.0 + 4.1, uv.y * 9.0 + t * 3.4));
        float streaks = smoothstep(0.28, 0.85, s1 * 0.62 + s2 * 0.38);

        // Soft feathered horizontal edges & heavy mist flare near bottom plunge pool
        float edgeX = smoothstep(0.0, 0.28, uv.x) * smoothstep(1.0, 0.72, uv.x);
        float topLip = smoothstep(1.0, 0.88, uv.y);
        float bottomFade = smoothstep(0.0, 0.22, uv.y);
        float mistPlume = exp(-uv.y * 5.2) * edgeX * (0.45 + 0.55 * s1);

        vec3 waterCol = mix(vec3(0.46, 0.56, 0.68), vec3(0.84, 0.88, 0.92), streaks);
        // Cool aerial blend so distant cascades belong naturally to the Himalayan massif
        vec3 col = mix(waterCol, uFogColor, 0.34);

        float alpha = (streaks * edgeX * topLip * bottomFade * 0.62) + (mistPlume * 0.42);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
      }
    `,
  });
}
