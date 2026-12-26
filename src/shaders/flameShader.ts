import * as THREE from 'three';

/**
 * Multi-layer turbulent ceremonial fire shader.
 * layer = 0 -> wide outer orange/crimson tongues
 * layer = 1 -> medium yellow-gold rolling flame
 * layer = 2 -> tight white-hot inner core
 * Replaces opaque glowing spheres with natural transparent rising flame plumes.
 */
export function createFlameMaterial(seed = 0, layer: 0 | 1 | 2 = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uLayer: { value: layer },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uLayer;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uTime * (4.1 + uLayer * 0.65) + uSeed * 9.7;
        float y = clamp(uv.y, 0.0, 1.0);
        float bend = y * pow(max(y, 0.0001), 0.78);
        float amp = uLayer < 0.5 ? 0.085 : (uLayer < 1.5 ? 0.062 : 0.036);
        // Gentle mountain breeze leaning flame subtly rightward
        pos.x += bend * amp * 1.15 + (sin(t + y * 5.2) * amp + sin(t * 2.3 + y * 8.5) * amp * 0.45) * bend;
        pos.z += cos(t * 1.6 + y * 4.4) * amp * 0.55 * bend;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uLayer;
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
          p *= 2.15;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime * (4.6 + uLayer * 0.85) + uSeed * 6.3;

        // Rising turbulent FBM licks breaking up the flame edges
        float n1 = fbm(vec2(uv.x * 4.6 + uLayer * 2.7, uv.y * 3.8 - t * 1.45)) - 0.5;
        float n2 = fbm(vec2(uv.x * 9.5 + 3.1, uv.y * 6.2 - t * 2.35)) - 0.5;
        float turb = (n1 * 0.24 + n2 * 0.11) * smoothstep(0.02, 0.72, uv.y);

        float clampedY = clamp(uv.y, 0.0001, 1.0);
        float baseBulge = sin(pow(clampedY, 0.48) * 3.14159265);

        float widthScale = uLayer < 0.5 ? 0.36 : (uLayer < 1.5 ? 0.24 : 0.14);
        float taper = uLayer < 0.5 ? 0.36 : (uLayer < 1.5 ? 0.48 : 0.56);
        float halfW = baseBulge * widthScale * (1.0 - uv.y * taper);
        float dx = abs((uv.x - 0.5) + turb);

        // Eroded flame silhouette with wispy upper licks
        float lickMask = smoothstep(halfW + 0.1, max(0.0, halfW - 0.08), dx - n1 * 0.08 * uv.y);
        float topCut = uLayer < 0.5 ? 0.96 : (uLayer < 1.5 ? 0.82 : 0.56);
        float vert = smoothstep(0.0, 0.11, uv.y) * smoothstep(topCut, topCut * 0.28, uv.y);
        // Carve occasional broken tip tongues for organic fire motion
        float breakUp = smoothstep(0.14, 0.58, 1.0 - uv.y * 0.85 + n1 * 0.55 + n2 * 0.35);

        float flicker = 0.84 + 0.16 * sin(t * 2.1 + n1 * 4.5);

        vec3 outerColor = mix(vec3(0.82, 0.19, 0.02), vec3(1.0, 0.48, 0.08), smoothstep(0.9, 0.18, uv.y));
        vec3 midColor = mix(vec3(1.0, 0.56, 0.08), vec3(1.0, 0.88, 0.34), smoothstep(0.75, 0.12, uv.y));
        vec3 coreColor = mix(vec3(1.0, 0.9, 0.55), vec3(1.0, 0.98, 0.92), smoothstep(0.42, 0.06, uv.y));

        vec3 col = uLayer < 0.5 ? outerColor : (uLayer < 1.5 ? midColor : coreColor);
        float energy = uLayer < 0.5 ? 0.92 : (uLayer < 1.5 ? 1.18 : 1.55);

        float alpha = lickMask * vert * breakUp * flicker;
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col * energy, alpha * (uLayer < 0.5 ? 0.68 : (uLayer < 1.5 ? 0.78 : 0.88)));
      }
    `,
  });
}

/**
 * Subtle translucent rising heat-haze shimmer card hovering above burning torches.
 */
export function createHeatShimmerMaterial(seed = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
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
      varying vec2 vUv;

      void main() {
        float t = uTime * 3.8 + uSeed * 4.1;
        float ripple = sin(vUv.y * 22.0 - t * 2.6 + sin(vUv.x * 14.0 + t)) * 0.5 + 0.5;
        float edgeX = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
        float edgeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float alpha = ripple * edgeX * edgeY * 0.055;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vec3(1.0, 0.74, 0.42), alpha);
      }
    `,
  });
}
