import * as THREE from 'three';

export interface SecondaryClothUniforms {
  uClothTime: { value: number };
  uClothVel: { value: THREE.Vector3 };
  uClothGust: { value: number };
}

/**
 * Attaches lightweight GPU vertex displacement to Veer's real skinned cloth & hair meshes:
 * - `Veer_Sash`: pinned cleanly at waist (y = 0.969 in GLB space), increasing smoothly toward hem (y = 0.470),
 *   responding to Himalayan wind, walking/sprinting drag, turn inertia, jump lag, and sudden stops.
 * - `Veer_Topknot`: subtle wind flutter pinned at hair band base.
 * - `Veer_Scabbard` / `Veer_TalwarFittings` / `Veer_TalwarGrip`: subtle hip inertia rattle without detachment.
 */
export function attachSecondaryClothShaders(root: THREE.Object3D): SecondaryClothUniforms {
  const uniforms: SecondaryClothUniforms = {
    uClothTime: { value: 0 },
    uClothVel: { value: new THREE.Vector3(0, 0, 0) },
    uClothGust: { value: 1.0 },
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    const isSash = mesh.name.includes('Veer_Sash');
    const isTopknot = mesh.name.includes('Veer_Topknot');
    const isSword =
      mesh.name.includes('Veer_Scabbard') ||
      mesh.name.includes('Veer_TalwarFittings') ||
      mesh.name.includes('Veer_TalwarGrip');

    if (!isSash && !isTopknot && !isSword) return;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clonedMats = mats.map((m) => {
      const mat = (m as THREE.MeshStandardMaterial).clone();
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uClothTime = uniforms.uClothTime;
        shader.uniforms.uClothVel = uniforms.uClothVel;
        shader.uniforms.uClothGust = uniforms.uClothGust;

        shader.vertexShader =
          `
          uniform float uClothTime;
          uniform vec3 uClothVel;
          uniform float uClothGust;
          ` + shader.vertexShader;

        if (isSash) {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            // Exact Veer_Sash waist pin from GLB audit: max Y = 0.969, hem Y = 0.470
            float sPin = clamp((0.969 - position.y) / 0.499, 0.0, 1.0);
            float sWeight = sPin * sPin;
            float windWave = sin(uClothTime * 2.85 + position.y * 7.5 + position.x * 5.0) * 0.022 * uClothGust;
            float flutter = cos(uClothTime * 5.9 + position.y * 14.0) * 0.008 * uClothGust;
            // Trailing inertia behind local motion velocity (clamped to prevent extreme stretch)
            vec3 drag = clamp(-uClothVel * 0.048, vec3(-0.18, -0.06, -0.18), vec3(0.18, 0.08, 0.18));
            transformed.x += (windWave + drag.x) * sWeight;
            transformed.y += drag.y * sWeight * 0.4;
            transformed.z += (abs(windWave) * 0.8 + flutter + drag.z) * sWeight;
            `,
          );
        } else if (isTopknot) {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            float tPin = clamp((position.y - 1.72) / 0.14, 0.0, 1.0);
            float hWave = sin(uClothTime * 4.2 + position.x * 16.0) * 0.006 * uClothGust;
            transformed.x += (hWave + clamp(-uClothVel.x * 0.008, -0.018, 0.018)) * tPin;
            transformed.z += clamp(-uClothVel.z * 0.008, -0.018, 0.018) * tPin;
            `,
          );
        } else if (isSword) {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            // Very subtle scabbard inertia near bottom tip while hilt stays firmly anchored
            float swPin = clamp((1.05 - position.y) / 0.72, 0.0, 1.0);
            float rattle = sin(uClothTime * 9.5) * min(0.008, length(uClothVel.xz) * 0.0014);
            transformed.x += (rattle + clamp(-uClothVel.x * 0.006, -0.025, 0.025)) * swPin;
            transformed.z += clamp(-uClothVel.z * 0.005, -0.02, 0.02) * swPin;
            `,
          );
        }
      };
      return mat;
    });

    mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
  });

  return uniforms;
}
