import * as THREE from 'three';

/**
 * Custom GLSL shader for DIVYADHANU's engraved internal energy channels.
 * Flows outward from the central crystal (u = 0) toward both golden limb tips (u = 1)
 * with noise distortion, sequential pulse ripples, and restrained selective bloom
 * so the physical bronze and gold craftsmanship always remains crisp and legible.
 */
export function createDivineChannelMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uAwakening: { value: 0.0 },
      uColorGold: { value: new THREE.Color('#df942b') },
      uColorCore: { value: new THREE.Color('#fff1c4') },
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
      uniform float uIntensity;
      uniform float uAwakening;
      uniform vec3 uColorGold;
      uniform vec3 uColorCore;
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
        float u = clamp(vUv.x, 0.0, 1.0);
        float v = clamp(vUv.y, 0.0, 1.0);

        // Living organic noise distortion traveling outward from grip (u=0) to tip (u=1)
        float n = noise(vec2(u * 14.0 - uTime * 1.85, v * 5.0 + uTime * 0.4));
        float flow = 0.5 + 0.5 * sin(u * 18.0 - uTime * (2.6 + uAwakening * 2.4) + n * 2.2);

        // Sequential ignition wave traveling outward during awakening
        float revealFront = mix(1.25, 1.05, uAwakening);
        float wave = smoothstep(0.08, 0.0, abs(u - fract(uTime * 0.34 + 0.1))) * (0.45 + uAwakening * 1.15);
        float seqLit = smoothstep(u - 0.18, u + 0.06, mix(0.95, 1.12, uAwakening) * revealFront);

        // Crisp narrow engraved filament along channel center
        float across = max(sin(v * 3.14159265), 0.0);
        float core = across * pow(max(across, 0.0001), 1.6);

        // Subtle base breathing so channels whisper alive even at idle
        float breathe = 0.62 + 0.38 * sin(uTime * 1.55);
        float taper = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.9, u);

        float energy = (0.34 + 0.52 * flow + wave * 1.1) * core * breathe * taper * seqLit;
        energy *= (0.72 + uAwakening * 1.65) * uIntensity;

        vec3 col = mix(uColorGold, uColorCore, clamp(smoothstep(0.35, 1.25, energy), 0.0, 1.0));
        float alpha = clamp(energy * 0.95, 0.0, 0.96);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.05 + uAwakening * 1.15), alpha);
      }
    `,
  });
}

/**
 * Custom GLSL shader for DIVYADHANU's taut golden-white divine bowstring.
 * Supports traveling energy pulses, controlled harmonic vibration, and awakening surge.
 */
export function createEnergyStringMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uAwakening: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAwakening;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = clamp(uv.y, 0.0, 1.0);
        float vibAmp = 0.0018 + uAwakening * 0.0045;
        float vib = sin(t * 3.14159265) * sin(uTime * (14.0 + uAwakening * 22.0)) * vibAmp;
        pos.x += vib;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uAwakening;
      varying vec2 vUv;
      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);
        float p1 = 0.5 + 0.5 * sin(y * 16.0 - uTime * (4.4 + uAwakening * 5.0));
        float p2 = 0.5 + 0.5 * sin(y * 11.0 + uTime * (3.6 + uAwakening * 4.0));
        float mid = 0.72 + 0.28 * sin(y * 3.14159265);
        float pulse = (p1 * 0.55 + p2 * 0.45) * mid;
        float energy = (0.58 + pulse * 0.65) * (0.85 + uAwakening * 1.45) * uIntensity;
        vec3 col = mix(vec3(0.95, 0.68, 0.24), vec3(1.0, 0.97, 0.88), clamp(smoothstep(0.45, 1.35, energy), 0.0, 1.0));
        float alpha = clamp(0.56 + 0.36 * energy, 0.0, 0.96);
        gl_FragColor = vec4(col * (1.28 + uAwakening * 1.1), alpha);
      }
    `,
  });
}

/**
 * Custom GLSL shader for subtle organic golden energy wisp ribbons drifting near the bow.
 * Replaces artificial symmetrical DNA spirals with erratic ephemeral filaments.
 */
export function createEnergyTrailMaterial(seed = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uIntensity: { value: 1.0 },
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
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float u = clamp(vUv.x, 0.0, 1.0);
        float v = clamp(vUv.y, 0.0, 1.0);
        float head = fract(uTime * (0.28 + mod(uSeed, 0.14)) + uSeed * 3.17);
        float dist = u - head;
        if (dist < -0.5) dist += 1.0;
        if (dist > 0.5) dist -= 1.0;
        float wisp = smoothstep(-0.28, 0.02, dist) * smoothstep(0.08, -0.02, dist);
        float across = max(sin(v * 3.14159265), 0.0);
        float core = across * pow(max(across, 0.0001), 0.9);
        float fadeEnds = smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.88, u);
        float alpha = wisp * core * fadeEnds * clamp(0.45 * uIntensity, 0.0, 0.9);
        if (alpha < 0.008) discard;
        vec3 col = mix(vec3(0.9, 0.56, 0.14), vec3(1.0, 0.92, 0.66), core);
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
  });
}
