import * as THREE from 'three';

export type PolyHavenTextureId =
  | 'mossy_sandstone'
  | 'large_sandstone_blocks'
  | 'medieval_blocks_02'
  | 'mossy_cobblestone'
  | 'mossy_rock'
  | 'cliff_side'
  | 'brown_mud_leaves_01'
  | 'green_metal_rust'
  | 'brown_leather'
  | 'bark_brown_02';

export interface LoadedPBRSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  aoMap: THREE.Texture;
  displacementMap: THREE.Texture;
}

const loader = new THREE.TextureLoader();
const baseCache = new Map<PolyHavenTextureId, LoadedPBRSet>();
const clonedCache = new Map<string, LoadedPBRSet>();

function configureTex(
  tex: THREE.Texture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function loadRaw(id: PolyHavenTextureId, slot: string, isColor: boolean): THREE.Texture {
  const url = `/textures/${id}/${slot}.jpg`;
  const tex = loader.load(
    url,
    () => {
      tex.needsUpdate = true;
    },
    undefined,
    (err) => {
      console.warn(`[THE LAST ASTRA] Failed to load texture ${url}`, err);
    },
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

/**
 * Cached loader for verified CC0 Poly Haven 1K PBR texture sets under `/textures/`.
 * Shares underlying image data across repeat variations to minimize VRAM usage.
 */
export function getPolyHavenPBR(
  id: PolyHavenTextureId,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 8,
): LoadedPBRSet {
  const key = `${id}:${repeatX}:${repeatY}`;
  const hit = clonedCache.get(key);
  if (hit) return hit;

  let base = baseCache.get(id);
  if (!base) {
    base = {
      map: loadRaw(id, 'albedo', true),
      normalMap: loadRaw(id, 'normal', false),
      roughnessMap: loadRaw(id, 'roughness', false),
      aoMap: loadRaw(id, 'ao', false),
      displacementMap: loadRaw(id, 'displacement', false),
    };
    baseCache.set(id, base);
  }

  const cloneWith = (src: THREE.Texture, isColor: boolean) => {
    const t = repeatX === 1 && repeatY === 1 ? src : src.clone();
    return configureTex(t, isColor, repeatX, repeatY, maxAniso);
  };

  const set: LoadedPBRSet = {
    map: cloneWith(base.map, true),
    normalMap: cloneWith(base.normalMap, false),
    roughnessMap: cloneWith(base.roughnessMap, false),
    aoMap: cloneWith(base.aoMap, false),
    displacementMap: cloneWith(base.displacementMap, false),
  };
  clonedCache.set(key, set);
  return set;
}

/** Copies `uv` into `uv1` when needed so Three.js `aoMap` darkens architectural crevices properly. */
export function ensureAOChannel(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.attributes.uv && !geo.attributes.uv1) {
    geo.setAttribute('uv1', geo.attributes.uv.clone());
  }
  return geo;
}

/* -------------------------------------------------------------------------- */
/*  Cached alpha-cutout foliage & VFX textures (procedural crisp sprites)     */
/* -------------------------------------------------------------------------- */

const spriteCache = new Map<string, THREE.CanvasTexture>();

export function getGrassTuftAlphaTexture(): THREE.CanvasTexture {
  const key = 'grass_tuft_alpha';
  if (spriteCache.has(key)) return spriteCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const blades = [
    { bx: 52, tx: 18, h: 175, w: 15, col: '#2d3f22' },
    { bx: 78, tx: 46, h: 215, w: 16, col: '#3a4f29' },
    { bx: 108, tx: 88, h: 238, w: 18, col: '#485d31' },
    { bx: 128, tx: 126, h: 248, w: 18, col: '#566b38' },
    { bx: 148, tx: 168, h: 228, w: 17, col: '#3d522a' },
    { bx: 174, tx: 204, h: 205, w: 16, col: '#4f6231' },
    { bx: 198, tx: 238, h: 165, w: 14, col: '#314424' },
    { bx: 94, tx: 60, h: 150, w: 14, col: '#696636' },
    { bx: 162, tx: 196, h: 145, w: 13, col: '#5e5c2f' },
  ];
  for (const b of blades) {
    const grad = ctx.createLinearGradient(b.bx, 256, b.tx, 256 - b.h);
    grad.addColorStop(0.0, '#182414');
    grad.addColorStop(0.55, b.col);
    grad.addColorStop(1.0, '#7c8248');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.bx - b.w * 0.5, 256);
    ctx.quadraticCurveTo(b.bx - b.w * 0.25, 256 - b.h * 0.55, b.tx, 256 - b.h);
    ctx.quadraticCurveTo(b.bx + b.w * 0.35, 256 - b.h * 0.55, b.bx + b.w * 0.5, 256);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteCache.set(key, tex);
  return tex;
}

export function getFernFrondAlphaTexture(): THREE.CanvasTexture {
  const key = 'fern_frond_alpha';
  if (spriteCache.has(key)) return spriteCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Central stem
  ctx.strokeStyle = '#25381b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 256);
  ctx.quadraticCurveTo(132, 130, 128, 12);
  ctx.stroke();

  // Paired leaflets tapering up the frond
  const pairs = 13;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 232 - t * 204;
    const len = Math.sin(Math.pow(Math.max(t, 0.01), 0.72) * Math.PI) * 96 + 10;
    const leafW = 11 * (1 - t * 0.55) + 3;
    for (const dir of [-1, 1]) {
      const grad = ctx.createLinearGradient(128, y, 128 + dir * len, y - 16);
      grad.addColorStop(0, '#1f3318');
      grad.addColorStop(0.6, '#395528');
      grad.addColorStop(1, '#586d35');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(128 + dir * len * 0.48, y - leafW - 10, 128 + dir * len, y - 18);
      ctx.quadraticCurveTo(128 + dir * len * 0.5, y + leafW - 6, 128, y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteCache.set(key, tex);
  return tex;
}

export function getPineBoughAlphaTexture(): THREE.CanvasTexture {
  const key = 'pine_bough_alpha';
  if (spriteCache.has(key)) return spriteCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Soft Himalayan deodar pine needle cluster
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const r = 42 + ((i * 37) % 68);
    const x2 = 128 + Math.cos(a) * r;
    const y2 = 128 + Math.sin(a) * (r * 0.85);
    ctx.strokeStyle = i % 3 === 0 ? '#18261d' : i % 3 === 1 ? '#223326' : '#2d4030';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 10, 128 + Math.sin(a) * 10);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteCache.set(key, tex);
  return tex;
}

export function getSmokePuffTexture(): THREE.CanvasTexture {
  const key = 'smoke_puff';
  if (spriteCache.has(key)) return spriteCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(180, 175, 170, 0.52)');
  grad.addColorStop(0.35, 'rgba(120, 118, 122, 0.28)');
  grad.addColorStop(0.7, 'rgba(70, 72, 82, 0.1)');
  grad.addColorStop(1.0, 'rgba(40, 44, 54, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  spriteCache.set(key, tex);
  return tex;
}

export function getSaffronBannerTexture(): THREE.CanvasTexture {
  const key = 'saffron_banner';
  if (spriteCache.has(key)) return spriteCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  // Torn triangular ancient saffron temple pennant
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(128, 14);
  ctx.lineTo(116, 130);
  ctx.lineTo(94, 152);
  ctx.lineTo(106, 206);
  ctx.lineTo(66, 252);
  ctx.lineTo(44, 212);
  ctx.lineTo(24, 240);
  ctx.lineTo(8, 176);
  ctx.lineTo(0, 198);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, 128, 256);
  grad.addColorStop(0, '#8e3616');
  grad.addColorStop(0.5, '#762810');
  grad.addColorStop(1, '#3f150a');
  ctx.fillStyle = grad;
  ctx.fill();

  // Muted antique gold border & solar wheel emblem
  ctx.strokeStyle = 'rgba(196, 152, 74, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 12, 92, 118);

  ctx.beginPath();
  ctx.arc(56, 70, 22, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteCache.set(key, tex);
  return tex;
}

export function getFlowerClusterTexture(): THREE.CanvasTexture {
  const key = 'mountain_flower';
  if (spriteCache.has(key)) return spriteCache.get(key)!;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Small stems & leaves
  ctx.strokeStyle = '#324822';
  ctx.lineWidth = 3;
  [[42, 48], [64, 34], [86, 52]].forEach(([fx, fy]) => {
    ctx.beginPath();
    ctx.moveTo(64, 128);
    ctx.quadraticCurveTo(64, 86, fx, fy);
    ctx.stroke();
    // Subtle pale mountain blossoms (ivory/marigold)
    const petals = 5;
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2;
      ctx.fillStyle = fx === 64 ? '#e5b864' : '#d8cfc0';
      ctx.beginPath();
      ctx.ellipse(fx + Math.cos(a) * 7, fy + Math.sin(a) * 7, 5, 3, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#a86b1a';
    ctx.beginPath();
    ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteCache.set(key, tex);
  return tex;
}
