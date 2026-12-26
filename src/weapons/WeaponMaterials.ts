import * as THREE from 'three';
import { getAntiqueGoldTextures } from '../utils/textures';
import { getPolyHavenPBR } from '../utils/pbrLoader';

export interface WeaponMaterialSet {
  darkCelestialBronze: THREE.MeshPhysicalMaterial;
  weatheredGold: THREE.MeshPhysicalMaterial;
  darkPolishedIron: THREE.MeshPhysicalMaterial;
  wrappedLeather: THREE.MeshStandardMaterial;
  bronzeTrim: THREE.MeshStandardMaterial;
  microAmberGem: THREE.MeshStandardMaterial;
  dispose: () => void;
}

const cache = new Map<number, WeaponMaterialSet>();

/**
 * Shared cached PBR material suite for DIVYADHANU.
 * Combines real Poly Haven CC0 maps (`green_metal_rust`, `brown_leather`) with
 * engraved antique gold filigree canvas relief so the bow looks forged, oxidized,
 * and ancient even with all magical VFX disabled.
 */
export function getWeaponMaterials(maxAnisotropy = 8): WeaponMaterialSet {
  const key = Math.min(8, Math.max(1, maxAnisotropy));
  const hit = cache.get(key);
  if (hit) return hit;

  const goldTex = getAntiqueGoldTextures(key);
  const metalPBR = getPolyHavenPBR('green_metal_rust', 2.0, 2.0, key);
  const leatherPBR = getPolyHavenPBR('brown_leather', 2.2, 2.2, key);

  // Primary metal: dark antique celestial bronze with subtle verdigris/oxidation & edge sheen
  const darkCelestialBronze = new THREE.MeshPhysicalMaterial({
    map: metalPBR.map,
    normalMap: metalPBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: metalPBR.roughnessMap,
    color: '#4f3f2f',
    metalness: 0.9,
    roughness: 0.34,
    clearcoat: 0.25,
    clearcoatRoughness: 0.42,
    reflectivity: 0.85,
  });

  // Secondary metal: weathered ornamental antique gold with engraved relief
  const weatheredGold = new THREE.MeshPhysicalMaterial({
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: goldTex.roughnessMap,
    color: '#cfa04c',
    metalness: 0.94,
    roughness: 0.28,
    emissive: '#59360c',
    emissiveIntensity: 0.14,
    clearcoat: 0.2,
    clearcoatRoughness: 0.35,
  });

  // Internal structural frame: dark forged Damascus-like iron
  const darkPolishedIron = new THREE.MeshPhysicalMaterial({
    normalMap: metalPBR.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: metalPBR.roughnessMap,
    color: '#202228',
    metalness: 0.92,
    roughness: 0.29,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });

  // Hand-wrapped dark brown leather handle using real Poly Haven brown_leather PBR
  const wrappedLeather = new THREE.MeshStandardMaterial({
    map: leatherPBR.map,
    normalMap: leatherPBR.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: leatherPBR.roughnessMap,
    color: '#4a2e1e',
    roughness: 0.78,
    metalness: 0.05,
  });

  // Beveled edge trim & riveted collar bronze
  const bronzeTrim = new THREE.MeshStandardMaterial({
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: metalPBR.roughnessMap,
    color: '#8f6c37',
    metalness: 0.9,
    roughness: 0.32,
  });

  // Small inlaid amber accent stones embedded in limb shoulders & tips
  const microAmberGem = new THREE.MeshStandardMaterial({
    color: '#e5a445',
    emissive: '#d67e18',
    emissiveIntensity: 1.05,
    roughness: 0.14,
    metalness: 0.18,
    toneMapped: false,
  });

  const set: WeaponMaterialSet = {
    darkCelestialBronze,
    weatheredGold,
    darkPolishedIron,
    wrappedLeather,
    bronzeTrim,
    microAmberGem,
    dispose: () => {
      // Cached globally; kept alive across mounts unless explicitly disposed
      darkCelestialBronze.dispose();
      weatheredGold.dispose();
      darkPolishedIron.dispose();
      wrappedLeather.dispose();
      bronzeTrim.dispose();
      microAmberGem.dispose();
      cache.delete(key);
    },
  };

  cache.set(key, set);
  return set;
}
