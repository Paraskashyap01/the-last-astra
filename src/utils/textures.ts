import * as THREE from 'three';
import { tileableFbm2D } from './noise';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap?: THREE.CanvasTexture;
}

const textureCache = new Map<string, PBRTextureSet>();
const singleTextureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalCanvas(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;

      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Weathered dark grey Himalayan carved sandstone/granite.
 * Natural sedimentary strata, vertical rain weathering streaks, fine pitting,
 * moss in crevices — NO repetitive brown brick grid.
 */
export function getSandstoneTextures(repeatX = 1, repeatY = 1, maxAniso = 8): PBRTextureSet {
  const key = `grey_sandstone_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const height = new Float32Array(size * size);
  const [albedoC, aCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const [aoC, aoCtx] = createCanvas(size);

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aoImg = aoCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;

      const broad = tileableFbm2D(u, v, 4, 4, 131);
      const streak = tileableFbm2D(u * 2.0, v * 0.5, 6, 3, 277);
      const grain = tileableFbm2D(u, v, 16, 2, 419);
      const pit = tileableFbm2D(u + 0.3, v + 0.1, 12, 2, 607);
      const crack = Math.abs(tileableFbm2D(u + 0.19, v + 0.42, 4, 3, 733) - 0.5);

      const strata = Math.sin(v * Math.PI * 10 + broad * 3.2) * 0.5 + 0.5;
      const isCrack = crack < 0.011;
      const isPit = pit < 0.24;

      // Subtle single monolithic drum seam (very restrained, not bricks)
      const seamY = Math.min(Math.abs(v - 0.5), 1 - Math.abs(v - 0.5));
      const isSeam = seamY + (grain - 0.5) * 0.008 < 0.009;

      let h = 0.52 + broad * 0.24 + grain * 0.14 + strata * 0.08;
      if (isPit) h -= 0.14;
      if (isCrack) h -= 0.24;
      if (isSeam) h -= 0.18;
      height[y * size + x] = Math.max(0.02, h);

      // Cool weathered dark grey stone with subtle warm mineral flecks
      const rainDark = 0.8 + streak * 0.26;
      let r = (108 + (broad - 0.5) * 40 + strata * 12 + (grain - 0.5) * 18) * rainDark;
      let g = (106 + (broad - 0.5) * 38 + strata * 10 + (grain - 0.5) * 17) * rainDark;
      let b = (103 + (broad - 0.5) * 34 + strata * 8 + (grain - 0.5) * 16) * rainDark;

      // Moss & dark lichen streaks nestled in crevices
      const moss = Math.max(0, (streak - 0.62) * 1.9) * (isCrack || isSeam ? 1.5 : 0.65);
      if (moss > 0.05) {
        const m = Math.min(0.62, moss);
        r = r * (1 - m) + 42 * m;
        g = g * (1 - m) + 56 * m;
        b = b * (1 - m) + 38 * m;
      }

      if (isCrack || isSeam) {
        r *= 0.52;
        g *= 0.53;
        b *= 0.55;
      } else if (isPit) {
        r *= 0.78;
        g *= 0.78;
        b *= 0.8;
      }

      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      const rough = isCrack || isSeam ? 248 : Math.round(Math.max(155, Math.min(242, 212 - strata * 18 + (grain - 0.5) * 26)));
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;

      const ao = isCrack || isSeam ? 95 : isPit ? 165 : Math.round((0.76 + broad * 0.24) * 255);
      aoImg.data[idx] = ao;
      aoImg.data[idx + 1] = ao;
      aoImg.data[idx + 2] = ao;
      aoImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);
  const normalC = buildNormalCanvas(height, size, 3.6);

  const set: PBRTextureSet = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY, maxAniso),
    normalMap: finalizeTexture(normalC, false, repeatX, repeatY, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY, maxAniso),
    aoMap: finalizeTexture(aoC, false, repeatX, repeatY, maxAniso),
  };
  textureCache.set(key, set);
  return set;
}

/**
 * Dark weathered carved Indian temple relief frieze (lotus petals, diamond beads, garlands).
 */
export function getCarvedReliefTextures(repeatX = 2, repeatY = 1, maxAniso = 8): PBRTextureSet {
  const key = `grey_carved_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [heightC, hCtx] = createCanvas(size);
  hCtx.fillStyle = '#4c4c4c';
  hCtx.fillRect(0, 0, size, size);

  const drawBand = (y: number, h: number, brightness: number) => {
    hCtx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
    hCtx.fillRect(0, y, size, h);
  };
  drawBand(0, 18, 205);
  drawBand(18, 12, 58);
  drawBand(size - 18, 18, 205);
  drawBand(size - 30, 12, 58);

  // Carved lotus petals
  hCtx.fillStyle = '#d8d8d8';
  for (let i = 0; i < 8; i++) {
    const cx = i * 32 + 16;
    hCtx.beginPath();
    hCtx.moveTo(cx, 38);
    hCtx.quadraticCurveTo(cx + 14, 62, cx + 10, 92);
    hCtx.lineTo(cx - 10, 92);
    hCtx.quadraticCurveTo(cx - 14, 62, cx, 38);
    hCtx.closePath();
    hCtx.fill();
    hCtx.fillStyle = '#555555';
    hCtx.beginPath();
    hCtx.arc(cx, 72, 3.8, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.fillStyle = '#d8d8d8';
  }

  // Central diamond & bead frieze
  drawBand(104, 8, 195);
  drawBand(144, 8, 195);
  for (let i = 0; i < 8; i++) {
    const cx = i * 32 + 16;
    hCtx.fillStyle = '#ececec';
    hCtx.beginPath();
    hCtx.moveTo(cx, 114);
    hCtx.lineTo(cx + 12, 128);
    hCtx.lineTo(cx, 142);
    hCtx.lineTo(cx - 12, 128);
    hCtx.closePath();
    hCtx.fill();
    hCtx.fillStyle = '#323232';
    hCtx.beginPath();
    hCtx.arc(cx, 128, 3, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Hanging garland scallops
  for (let i = 0; i < 8; i++) {
    const cx = i * 32 + 16;
    hCtx.strokeStyle = '#dfdfdf';
    hCtx.lineWidth = 4.5;
    hCtx.beginPath();
    hCtx.arc(cx, 166, 13.5, 0, Math.PI);
    hCtx.stroke();
    hCtx.fillStyle = '#c8c8c8';
    hCtx.beginPath();
    hCtx.arc(cx, 198, 4.8, 0, Math.PI * 2);
    hCtx.fill();
  }

  const hData = hCtx.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  const [albedoC, aCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const noise = tileableFbm2D(x / size, y / size, 8, 3, 557);
      const relief = hData[idx] / 255;
      height[y * size + x] = relief * 0.8 + noise * 0.2;

      const shade = 0.48 + relief * 0.56;
      const moss = Math.max(0, (noise - 0.6) * 1.9) * (1 - relief * 0.72);
      let r = (114 + (noise - 0.5) * 26) * shade;
      let g = (110 + (noise - 0.5) * 24) * shade;
      let b = (104 + (noise - 0.5) * 22) * shade;
      r = r * (1 - moss) + 42 * moss;
      g = g * (1 - moss) + 56 * moss;
      b = b * (1 - moss) + 38 * moss;

      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      const rough = Math.round(176 + (1 - relief) * 62);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = buildNormalCanvas(height, size, 4.6);

  const set: PBRTextureSet = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY, maxAniso),
    normalMap: finalizeTexture(normalC, false, repeatX, repeatY, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY, maxAniso),
  };
  textureCache.set(key, set);
  return set;
}

/**
 * Uneven dark basalt/sandstone temple paving slabs with crevices, moss, and damp sheen
 */
export function getTempleFloorTextures(repeatX = 4, repeatY = 4, maxAniso = 8): PBRTextureSet {
  const key = `grey_floor_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const height = new Float32Array(size * size);
  const [albedoC, aCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n1 = tileableFbm2D(u, v, 4, 4, 709);
      const n2 = tileableFbm2D(u, v, 8, 3, 811);
      const crackField = Math.abs(tileableFbm2D(u + 0.17, v + 0.31, 6, 3, 919) - 0.5);

      const row = Math.floor(v * 3);
      const rf = (v * 3) % 1;
      const cf = (u * 3 + (row % 2) * 0.42) % 1;
      const slabJitter = (Math.sin(row * 19.3 + Math.floor(u * 3 + (row % 2) * 0.42) * 41.7) * 0.5 + 0.5) - 0.5;
      const joint = Math.min(Math.min(rf, 1 - rf), Math.min(cf, 1 - cf));
      const isJoint = joint + (n2 - 0.5) * 0.03 < 0.028;
      const isCrack = crackField < 0.013;

      const idx = (y * size + x) * 4;
      let h = 0.56 + slabJitter * 0.12 + n1 * 0.22 + n2 * 0.14;
      if (isJoint) h = 0.08;
      else if (isCrack) h = 0.16;
      height[y * size + x] = h;

      let r = 74 + slabJitter * 18 + (n1 - 0.5) * 28 + (n2 - 0.5) * 14;
      let g = 73 + slabJitter * 17 + (n1 - 0.5) * 26 + (n2 - 0.5) * 14;
      let b = 74 + slabJitter * 16 + (n1 - 0.5) * 24 + (n2 - 0.5) * 12;

      const moss = isJoint
        ? Math.min(0.82, 0.3 + n2 * 0.65)
        : Math.max(0, (n1 - 0.64) * 2.1) * (isCrack ? 1.2 : 0.4);
      if (moss > 0.05) {
        const m = Math.min(0.76, moss);
        r = r * (1 - m) + 34 * m;
        g = g * (1 - m) + 50 * m;
        b = b * (1 - m) + 30 * m;
      }
      if (isCrack && moss < 0.3) {
        r *= 0.42;
        g *= 0.42;
        b *= 0.44;
      }

      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      const dampPatch = Math.max(0, (0.4 - n1) * 2.0);
      const rough = isJoint || isCrack ? 248 : Math.round(196 - dampPatch * 112);
      rImg.data[idx] = Math.max(70, Math.min(248, rough));
      rImg.data[idx + 1] = rImg.data[idx];
      rImg.data[idx + 2] = rImg.data[idx];
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = buildNormalCanvas(height, size, 4.1);

  const set: PBRTextureSet = {
    map: finalizeTexture(albedoC, true, repeatX, repeatY, maxAniso),
    normalMap: finalizeTexture(normalC, false, repeatX, repeatY, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, repeatX, repeatY, maxAniso),
  };
  textureCache.set(key, set);
  return set;
}

/** Brushed engraved antique gold PBR maps */
export function getAntiqueGoldTextures(maxAniso = 8): PBRTextureSet {
  const key = 'antique_gold';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const height = new Float32Array(size * size);
  const [albedoC, aCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const brush = tileableFbm2D(u * 0.5, v * 4, 8, 2, 1201);
      const patina = tileableFbm2D(u, v, 6, 3, 1303);
      const gx = Math.abs(((u * 8) % 1) - 0.5);
      const gy = Math.abs(((v * 4) % 1) - 0.5);
      const engrave = Math.abs(gx + gy - 0.42) < 0.032 ? 1 : 0;

      const idx = (y * size + x) * 4;
      height[y * size + x] = 0.5 + brush * 0.15 - engrave * 0.35;

      const r = 218 + (brush - 0.5) * 28 - patina * 24 - engrave * 95;
      const g = 174 + (brush - 0.5) * 22 - patina * 26 - engrave * 85;
      const b = 86 + (brush - 0.5) * 14 - patina * 18 - engrave * 52;

      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      const rough = Math.round(52 + patina * 66 + engrave * 112);
      rImg.data[idx] = Math.max(36, Math.min(220, rough));
      rImg.data[idx + 1] = rImg.data[idx];
      rImg.data[idx + 2] = rImg.data[idx];
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = buildNormalCanvas(height, size, 3.2);

  const set: PBRTextureSet = {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: finalizeTexture(normalC, false, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
  textureCache.set(key, set);
  return set;
}

export function getGlowParticleTexture(): THREE.CanvasTexture {
  const key = 'particle_glow';
  if (singleTextureCache.has(key)) return singleTextureCache.get(key)!;

  const size = 64;
  const [canvas, ctx] = createCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 246, 214, 1.0)');
  grad.addColorStop(0.3, 'rgba(255, 198, 108, 0.78)');
  grad.addColorStop(0.65, 'rgba(218, 142, 48, 0.2)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set(key, tex);
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow';
  if (singleTextureCache.has(key)) return singleTextureCache.get(key)!;

  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(4, 5, 10, 0.84)');
  grad.addColorStop(0.45, 'rgba(4, 5, 10, 0.48)');
  grad.addColorStop(0.8, 'rgba(4, 5, 10, 0.1)');
  grad.addColorStop(1.0, 'rgba(4, 5, 10, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  singleTextureCache.set(key, tex);
  return tex;
}

/**
 * Matte woven deep burnt saffron fabric texture with subtle irregular slub weave
 * and a thin muted gold embroidered border along both sides and the bottom hem.
 */
export function getWovenSaffronTextures(maxAniso = 8): PBRTextureSet {
  const key = 'woven_saffron_sash';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const height = new Float32Array(size * size);
  const [albedoC, aCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size; // 0 = top (pinned at belt), 1 = bottom hem

      // Fine cross-woven warp & weft textile grain
      const warp = Math.sin(u * Math.PI * 160) * 0.5 + 0.5;
      const weft = Math.sin(v * Math.PI * 160) * 0.5 + 0.5;
      const weave = ((Math.floor(u * 80) + Math.floor(v * 80)) % 2 === 0 ? warp : weft);
      const slub = tileableFbm2D(u, v, 8, 3, 2111);
      const wear = tileableFbm2D(u, v, 4, 2, 2203);

      // Thin muted gold embroidered border along left/right edges & bottom hem
      const edgeDistX = Math.min(u, 1 - u);
      const edgeDistBot = 1 - v;
      const isSideStripe =
        (edgeDistX > 0.032 && edgeDistX < 0.068) ||
        (edgeDistX > 0.088 && edgeDistX < 0.102);
      const isBotStripe =
        (edgeDistBot > 0.042 && edgeDistBot < 0.088) ||
        (edgeDistBot > 0.108 && edgeDistBot < 0.124);
      const diamondMotif =
        edgeDistBot > 0.048 && edgeDistBot < 0.082 &&
        Math.abs((((u * 16) % 1) - 0.5)) + Math.abs((edgeDistBot - 0.065) * 18) < 0.36;
      const isGold = isSideStripe || isBotStripe || diamondMotif;

      const idx = (y * size + x) * 4;
      height[y * size + x] = 0.45 + weave * 0.22 + slub * 0.14 + (isGold ? 0.2 : 0);

      // Subtle vertical darkening near belt crease and slightly weathered bottom edge
      const shade = 0.8 + wear * 0.24 - (v < 0.14 ? (0.14 - v) * 1.4 : 0);
      let r: number;
      let g: number;
      let b: number;
      if (isGold) {
        r = (162 + (weave - 0.5) * 20) * shade;
        g = (128 + (weave - 0.5) * 16) * shade;
        b = (68 + (weave - 0.5) * 12) * shade;
      } else {
        // Deep burnt saffron / rust-ochre (matte, never bright neon orange)
        r = (126 + (slub - 0.5) * 24 + (weave - 0.5) * 12) * shade;
        g = (48 + (slub - 0.5) * 12 + (weave - 0.5) * 6) * shade;
        b = (22 + (slub - 0.5) * 8 + (weave - 0.5) * 4) * shade;
      }

      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      // Matte woven textile roughness (gold thread only slightly smoother)
      const rough = isGold ? 168 : Math.round(234 + (weave - 0.5) * 18);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = buildNormalCanvas(height, size, 2.2);

  const map = finalizeTexture(albedoC, true, 1, 1, maxAniso);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const normalMap = finalizeTexture(normalC, false, 1, 1, maxAniso);
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  const roughnessMap = finalizeTexture(roughC, false, 1, 1, maxAniso);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  const set: PBRTextureSet = { map, normalMap, roughnessMap };
  textureCache.set(key, set);
  return set;
}

/**
 * Weathered hammered dark bronze armour texture (mottled patina, dints, worn roughness).
 */
export function getHammeredBronzeTextures(maxAniso = 8): PBRTextureSet {
  const key = 'hammered_bronze';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const height = new Float32Array(size * size);
  const [albedoC, aCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const dints = tileableFbm2D(u, v, 10, 3, 3109);
      const patina = tileableFbm2D(u, v, 5, 3, 3221);
      const scratch = tileableFbm2D(u * 2, v * 0.6, 12, 2, 3313);

      const idx = (y * size + x) * 4;
      height[y * size + x] = 0.5 + (dints - 0.5) * 0.45 + (scratch - 0.5) * 0.16;

      // Dark aged bronze with subtle greenish-brown oxide patina in recesses
      let r = 104 + (dints - 0.5) * 30 - patina * 24 + (scratch - 0.5) * 14;
      let g = 78 + (dints - 0.5) * 24 - patina * 14 + (scratch - 0.5) * 12;
      let b = 46 + (dints - 0.5) * 16 - patina * 4 + (scratch - 0.5) * 8;

      if (patina > 0.66) {
        const m = Math.min(0.35, (patina - 0.66) * 1.4);
        r = r * (1 - m) + 48 * m;
        g = g * (1 - m) + 64 * m;
        b = b * (1 - m) + 52 * m;
      }

      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      // Roughened antique bronze (NOT shiny mirror metal)
      const rough = Math.round(138 + patina * 72 + (1 - dints) * 34);
      rImg.data[idx] = Math.max(120, Math.min(238, rough));
      rImg.data[idx + 1] = rImg.data[idx];
      rImg.data[idx + 2] = rImg.data[idx];
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = buildNormalCanvas(height, size, 3.8);

  const set: PBRTextureSet = {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: finalizeTexture(normalC, false, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
  textureCache.set(key, set);
  return set;
}

/**
 * Grained weathered dark brown leather texture for jerkin, collar, and straps.
 */
export function getDarkLeatherTextures(maxAniso = 8): PBRTextureSet {
  const key = 'dark_leather';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const height = new Float32Array(size * size);
  const [albedoC, aCtx] = createCanvas(size);
  const [roughC, rCtx] = createCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const grain = tileableFbm2D(u, v, 14, 3, 4111);
      const crease = tileableFbm2D(u * 0.8, v * 1.5, 6, 3, 4219);

      const idx = (y * size + x) * 4;
      height[y * size + x] = 0.5 + (grain - 0.5) * 0.35 + (crease - 0.5) * 0.2;

      const r = 54 + (crease - 0.5) * 20 + (grain - 0.5) * 12;
      const g = 39 + (crease - 0.5) * 15 + (grain - 0.5) * 9;
      const b = 30 + (crease - 0.5) * 11 + (grain - 0.5) * 7;

      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      const rough = Math.round(182 + (grain - 0.5) * 44 - (crease - 0.5) * 22);
      rImg.data[idx] = Math.max(145, Math.min(238, rough));
      rImg.data[idx + 1] = rImg.data[idx];
      rImg.data[idx + 2] = rImg.data[idx];
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = buildNormalCanvas(height, size, 2.8);

  const set: PBRTextureSet = {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: finalizeTexture(normalC, false, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
  textureCache.set(key, set);
  return set;
}

export function disposeAllCachedTextures(): void {
  textureCache.forEach((set) => {
    set.map.dispose();
    set.normalMap.dispose();
    set.roughnessMap.dispose();
    set.aoMap?.dispose();
  });
  textureCache.clear();
  singleTextureCache.forEach((tex) => tex.dispose());
  singleTextureCache.clear();
}
