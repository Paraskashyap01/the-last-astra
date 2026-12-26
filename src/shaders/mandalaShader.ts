import * as THREE from 'three';

/**
 * Physically engraved stone sacred mandala / Astra chakra beneath the altar.
 * Layer 0 (`isProjection = false`): recessed carved dark stone grooves filled with
 * flowing restrained golden light that illuminates sequentially during awakening.
 * Layer 1 (`isProjection = true`): delicate translucent counter-rotating magical
 * projection hovering slightly above the physical stone carving.
 */
export function createMandalaMaterial(isProjection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: isProjection ? THREE.AdditiveBlending : THREE.NormalBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uAwakening: { value: 0.0 },
      uIsProjection: { value: isProjection ? 1.0 : 0.0 },
      uColorGold: { value: new THREE.Color('#c8923c') },
      uColorCore: { value: new THREE.Color('#ffe8aa') },
      uStoneGroove: { value: new THREE.Color('#1c1814') },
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
      uniform float uIsProjection;
      uniform vec3 uColorGold;
      uniform vec3 uColorCore;
      uniform vec3 uStoneGroove;
      varying vec2 vUv;

      float ring(float r, float radius, float width) {
        return smoothstep(width, 0.0, abs(r - radius));
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float a = atan(p.y, p.x);
        float spin = uIsProjection > 0.5 ? uTime * 0.065 : 0.0;
        float aMain = a + spin;
        float aSub = a - spin * 1.4;

        float pattern = 0.0;

        // Multiple concentric engraved circular rings
        pattern += ring(r, 0.96, 0.013) * 0.85;
        pattern += ring(r, 0.89, 0.008) * 0.65;
        pattern += ring(r, 0.72, 0.012) * 0.9;
        pattern += ring(r, 0.50, 0.010) * 0.82;
        pattern += ring(r, 0.30, 0.010) * 0.75;

        // 8 sculpted lotus petals in outer band
        float outerLotus = 0.72 + abs(cos(aMain * 4.0)) * 0.14;
        pattern += ring(r, outerLotus, 0.014) * 0.92 * smoothstep(0.69, 0.72, r) * smoothstep(0.89, 0.85, r);

        // 8 inner pointed lotus petals
        float innerLotus = 0.32 + abs(cos(aSub * 4.0)) * 0.14;
        pattern += ring(r, innerLotus, 0.013) * 0.88 * smoothstep(0.29, 0.33, r) * smoothstep(0.50, 0.46, r);

        // Interlocking sacred star / octa-diamond chords (two rotated squares)
        float sq1 = max(abs(cos(aMain) * r), abs(sin(aMain) * r));
        float sq2 = max(abs(cos(aMain + 0.785398) * r), abs(sin(aMain + 0.785398) * r));
        pattern += ring(sq1, 0.50, 0.011) * 0.85;
        pattern += ring(sq2, 0.50, 0.011) * 0.85;

        // Radial ornamental division lines (8 elemental axes + 16 fine rays)
        float ray8 = smoothstep(0.985, 0.998, cos(aMain * 4.0)) * smoothstep(0.30, 0.35, r) * smoothstep(0.95, 0.88, r);
        float ticks = smoothstep(0.94, 0.995, cos(aSub * 16.0)) * smoothstep(0.89, 0.90, r) * smoothstep(0.95, 0.94, r);
        pattern += ray8 * 0.55 + ticks * 0.65;

        // 8 elemental diamond glyph markers around r = 0.81
        float slotAng = mod(aMain + 3.14159265 + 0.392699, 0.785398) - 0.392699;
        vec2 slotLocal = vec2((r - 0.81), slotAng * 0.81);
        float diamond = smoothstep(0.036, 0.018, abs(slotLocal.x) + abs(slotLocal.y));
        pattern += diamond * 0.95;

        float edgeFade = smoothstep(1.0, 0.9, r);

        // Sequential radial energy flow sweeping outward from center toward the 8 slots
        float normAngle = (a + 3.14159265) / 6.2831853;
        float seqWave = smoothstep(normAngle - 0.14, normAngle + 0.05, uAwakening * 1.15);
        float energyFlow = 0.5 + 0.5 * sin(r * 16.0 - uTime * (1.8 + uAwakening * 2.8));
        float pulse = 0.78 + 0.22 * sin(uTime * 1.4);

        if (uIsProjection > 0.5) {
          // Subtle hovering golden projection (never flat neon)
          float glow = pattern * (0.28 + 0.55 * energyFlow) * (0.35 + uAwakening * 1.35) * pulse * edgeFade * uIntensity;
          float alpha = clamp(glow * 0.52, 0.0, 0.72);
          if (alpha < 0.008) discard;
          vec3 col = mix(uColorGold, uColorCore, clamp(smoothstep(0.25, 1.05, glow), 0.0, 1.0));
          gl_FragColor = vec4(col * (0.95 + uAwakening * 0.95), alpha);
        } else {
          // Engraved physical stone groove with dark recessed depth + inlaid gold light
          float grooveMask = clamp(pattern, 0.0, 1.0) * edgeFade;
          if (grooveMask < 0.02) discard;
          float litAmount = clamp((0.28 + 0.42 * energyFlow) * pulse + seqWave * uAwakening * 1.1, 0.0, 1.6);
          vec3 col = mix(uStoneGroove, mix(uColorGold, uColorCore, clamp(litAmount - 0.4, 0.0, 1.0)), clamp(litAmount * 0.82, 0.0, 1.0));
          float alpha = clamp(grooveMask * (0.68 + uAwakening * 0.25), 0.0, 0.94);
          gl_FragColor = vec4(col * (0.78 + litAmount * 0.58 * uIntensity), alpha);
        }
      }
    `,
  });
}
