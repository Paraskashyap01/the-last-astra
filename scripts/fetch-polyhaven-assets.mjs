/**
 * Downloads verified CC0 PBR textures (1K) and a 2K mountain dusk HDRI directly from
 * the official Poly Haven API (https://api.polyhaven.com). Never invents URLs.
 * Writes public/textures/MANIFEST.json and public/textures/PROVENANCE.md.
 */
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const TEX_ROOT = path.join(ROOT, 'public/textures');
const ENV_ROOT = path.join(ROOT, 'public/env');

const TEXTURE_IDS = [
  'mossy_sandstone',
  'large_sandstone_blocks',
  'medieval_blocks_02',
  'mossy_cobblestone',
  'mossy_rock',
  'cliff_side',
  'brown_mud_leaves_01',
  'green_metal_rust',
  'brown_leather',
  'bark_brown_02',
];

const HDRI_ID = 'qwantani_dusk_2';
const HEADERS = { 'User-Agent': 'TheLastAstra-Phase1.3/1.0' };

function isValidImage(buf) {
  if (buf.length < 16) return false;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  return false;
}

function isValidHDR(buf) {
  const head = buf.subarray(0, 16).toString('ascii');
  return head.startsWith('#?RADIANCE') || head.startsWith('#?RGBE');
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function downloadFile(url, dest, validator) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  const arr = new Uint8Array(await res.arrayBuffer());
  const buf = Buffer.from(arr);
  if (!validator(buf)) throw new Error(`Validation failed for downloaded file: ${dest}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return buf.byteLength;
}

async function fetchTextureSet(id) {
  const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
  const resKey = '1k';
  const mapEntries = [
    ['albedo', files.Diffuse || files.Albedo || files.Color],
    ['normal', files.nor_gl],
    ['roughness', files.Rough || files.roughness],
    ['ao', files.AO],
    ['displacement', files.Displacement || files.disp],
  ];

  const outDir = path.join(TEX_ROOT, id);
  fs.mkdirSync(outDir, { recursive: true });
  const record = { id, resolution: '1k', license: 'CC0-1.0', source: `https://polyhaven.com/a/${id}`, maps: {} };

  for (const [slot, node] of mapEntries) {
    if (!node || !node[resKey]) continue;
    // Prefer jpg for albedo/rough/ao/disp (compact, crisp) and jpg for normal (or png fallback)
    const entry = node[resKey].jpg || node[resKey].png;
    if (!entry || !entry.url) continue;
    const ext = entry.url.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    const filename = `${slot}.${ext}`;
    const dest = path.join(outDir, filename);
    const bytes = await downloadFile(entry.url, dest, isValidImage);
    record.maps[slot] = {
      path: `/textures/${id}/${filename}`,
      url: entry.url,
      bytes,
      format: ext,
    };
    console.log(`  [${id}] ${slot} (${ext}, ${Math.round(bytes / 1024)} KB)`);
  }
  return record;
}

async function fetchHDRI(id) {
  const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
  const hdrEntry = files?.hdri?.['2k']?.hdr || files?.hdri?.['1k']?.hdr;
  if (!hdrEntry?.url) throw new Error(`No HDR download found for ${id}`);
  const filename = `${id}_2k.hdr`;
  const dest = path.join(ENV_ROOT, filename);
  const bytes = await downloadFile(hdrEntry.url, dest, isValidHDR);
  console.log(`  [HDRI ${id}] 2k (${(bytes / (1024 * 1024)).toFixed(2)} MB)`);
  return {
    id,
    resolution: '2k',
    license: 'CC0-1.0',
    source: `https://polyhaven.com/a/${id}`,
    path: `/env/${filename}`,
    url: hdrEntry.url,
    bytes,
  };
}

async function main() {
  console.log('Fetching CC0 1K PBR textures from Poly Haven API...');
  const textures = [];
  for (const id of TEXTURE_IDS) {
    try {
      textures.push(await fetchTextureSet(id));
    } catch (err) {
      console.error(`Failed ${id}:`, err.message);
      throw err;
    }
  }
  console.log('Fetching CC0 2K mountain dusk HDRI from Poly Haven API...');
  const hdri = await fetchHDRI(HDRI_ID);

  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'Poly Haven (CC0 1.0 Public Domain)',
    hdri,
    textures,
  };
  fs.mkdirSync(TEX_ROOT, { recursive: true });
  fs.writeFileSync(path.join(TEX_ROOT, 'MANIFEST.json'), JSON.stringify(manifest, null, 2));

  const lines = [
    '# External Texture & HDRI Provenance (Phase 1.3)',
    '',
    'All assets below are **CC0 1.0 Universal (Public Domain)** downloaded directly from the official [Poly Haven](https://polyhaven.com) API via `scripts/fetch-polyhaven-assets.mjs`.',
    '',
    '## Environment HDRI (2K)',
    `- **${hdri.id}** (\`${hdri.path}\`, 2K, ${(hdri.bytes / (1024 * 1024)).toFixed(2)} MB) — [Source](${hdri.source})`,
    `  - Download URL: \`${hdri.url}\``,
    '',
    '## PBR Texture Sets (1K)',
    ...textures.flatMap((t) => [
      `### ${t.id} ([Source](${t.source}))`,
      ...Object.entries(t.maps).map(([slot, m]) => `- **${slot}**: \`${m.path}\` (${Math.round(m.bytes / 1024)} KB) — \`${m.url}\``),
    ]),
    '',
  ];
  fs.writeFileSync(path.join(TEX_ROOT, 'PROVENANCE.md'), lines.join('\n'), 'utf8');
  console.log('SUCCESS: Wrote public/textures/MANIFEST.json and PROVENANCE.md');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
