import * as THREE from 'three';

export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#f2cfa0') },
      uIntensity: { value: 0.075 },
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
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float sx = max(sin(vUv.x * 3.14159265), 0.0);
        float edgeX = sx * sx * sx;
        float falloffY = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float shafts = 0.6
          + 0.25 * sin(vUv.x * 15.0 + uTime * 0.16)
          + 0.15 * sin(vUv.x * 27.0 - uTime * 0.12);

        float alpha = edgeX * falloffY * shafts * uIntensity;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `,
  });
}
