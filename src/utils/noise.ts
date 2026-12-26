/** Fast deterministic 2D & 3D value noise / fBm for terrain and procedural textures */

function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, y: number, seed = 1337): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Tileable periodic 2D value noise */
export function tileableNoise2D(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed = 1337,
): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const y0 = ((iy % periodY) + periodY) % periodY;
  const y1 = (y0 + 1) % periodY;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2D(
  x: number,
  y: number,
  octaves = 4,
  seed = 1337,
  persistence = 0.5,
  lacunarity = 2.0,
): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise2D(x * frequency, y * frequency, seed + i * 31);
    norm += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }
  return value / norm;
}

export function tileableFbm2D(
  u: number,
  v: number,
  basePeriod: number,
  octaves = 4,
  seed = 1337,
): number {
  let value = 0;
  let amplitude = 0.5;
  let period = basePeriod;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * tileableNoise2D(u * period, v * period, period, period, seed + i * 97);
    norm += amplitude;
    amplitude *= 0.5;
    period *= 2;
  }
  return value / norm;
}

/** Ridged multifractal noise for sharp Himalayan mountain peaks */
export function ridgedFbm2D(x: number, y: number, octaves = 5, seed = 42): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = valueNoise2D(x * freq, y * freq, seed + i * 53);
    n = 1.0 - Math.abs(n * 2.0 - 1.0);
    n = n * n;
    sum += n * amp * prev;
    prev = Math.max(0.25, Math.min(1, n * 1.4));
    freq *= 2.05;
    amp *= 0.5;
  }
  return sum;
}
