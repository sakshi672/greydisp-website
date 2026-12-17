// Converts the supplied screen designs (design/screens/*.svg, 800×480) into optimised greyscale
// WebP textures for the 3D display (public/screens/*.webp, 1600×960 = 2× the panel resolution).
// The source SVGs embed large PNGs (up to 16 MB), so they are never shipped to the browser directly.
// Run: npm run screens
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SRC = path.resolve('design/screens');
const OUT = path.resolve('public/screens');
const PREVIEW = process.env.PREVIEW_DIR; // optional: also write JPEG previews here

/**
 * Source file → published slug + the display feature it belongs to.
 * To add more artwork (e.g. extra photos or wallpapers): put the SVG in design/screens,
 * add a line here, and run `npm run screens`. Order within a feature = display order.
 * `hold: true` converts the file but keeps it off the live site (see the reason).
 */
const MAP = {
  'world clock full.svg': { slug: 'world-clock', feature: 'worldclock' },
  'flip clock full.svg': { slug: 'flip-clock', feature: 'flipclock' },
  'sports full.svg': { slug: 'sports', feature: 'sports' },
  'photo full.svg': { slug: 'photo', feature: 'photos' },
  'vns.svg': { slug: 'wallpaper-vns', feature: 'wallpapers' },
  'Konak.svg': { slug: 'wallpaper-konak', feature: 'wallpapers' },
  // Held: shows a recognisable real person. Publish only once the right to use her likeness is confirmed.
  'Bell.svg': { slug: 'wallpaper-bell', feature: 'wallpapers', hold: true },
  'Quote Full.svg': { slug: 'message', feature: 'message' },
  'weather full.svg': { slug: 'weather', feature: 'weather' },
  'market tracker full.svg': { slug: 'market', feature: 'market' },
};
const FEATURE_ORDER = ['worldclock', 'flipclock', 'sports', 'photos', 'wallpapers', 'message', 'weather', 'market'];

await mkdir(OUT, { recursive: true });
if (PREVIEW) await mkdir(PREVIEW, { recursive: true });

/**
 * Embedded base64 images make some SVGs too large for the SVG parser (libxml's 10 MB node limit).
 * Move each embedded image into a sibling file and reference it by relative path instead.
 */
async function externaliseImages(file, slug) {
  const src = await readFile(path.join(SRC, file), 'utf8');
  let i = 0;
  const written = [];
  const svg = src.replace(/(xlink:href|href)="data:image\/(png|jpe?g);base64,([^"]+)"/g, (_m, attr, ext, b64) => {
    const name = `${slug}-${i++}.${ext === 'png' ? 'png' : 'jpg'}`;
    written.push(writeFile(path.join(TMP, name), Buffer.from(b64.replace(/\s+/g, ''), 'base64')));
    return `${attr}="${name}"`;
  });
  await Promise.all(written);
  const out = path.join(TMP, `${slug}.svg`);
  await writeFile(out, svg);
  return out;
}

/** Sources with a visible 1–3 px vertical stitching seam in their embedded photo. */
const REPAIR_SEAMS = new Set(['photo']);

/**
 * Finds columns that differ sharply and consistently from their neighbours along the whole
 * height (a stitching seam, not image detail) and replaces them by interpolating the neighbours.
 */
async function repairVerticalSeams(pipeline) {
  const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const px = (x, y) => data[(y * w + x) * c];
  const score = new Float64Array(w);
  for (let x = 3; x < w - 3; x++) {
    let s = 0;
    for (let y = 0; y < h; y += 2) s += px(x, y) - (px(x - 3, y) + px(x + 3, y)) / 2;
    score[x] = Math.abs(s / (h / 2));
  }
  const sorted = [...score].sort((a, b) => a - b);
  const median = sorted[Math.floor(w / 2)];
  const bad = [];
  for (let x = 3; x < w - 3; x++) if (score[x] > Math.max(4, median * 6)) bad.push(x);
  for (const x of bad) {
    let l = x - 1; while (bad.includes(l)) l--;
    let r = x + 1; while (bad.includes(r)) r++;
    const t = (x - l) / (r - l);
    for (let y = 0; y < h; y++) {
      for (let k = 0; k < c; k++) {
        const i = (y * w + x) * c + k;
        data[i] = Math.round(data[(y * w + l) * c + k] * (1 - t) + data[(y * w + r) * c + k] * t);
      }
    }
  }
  if (bad.length) console.log(`  repaired seam columns: ${bad.join(', ')}`);
  return sharp(data, { raw: { width: w, height: h, channels: c } });
}

const TMP = path.join(SRC, '.tmp');
await mkdir(TMP, { recursive: true });

const files = (await readdir(SRC)).filter((f) => f.endsWith('.svg'));
for (const file of files) {
  const slug = MAP[file]?.slug;
  if (!slug) {
    console.warn(`skipped (no mapping): ${file}`);
    continue;
  }
  const input = await externaliseImages(file, slug);
  let img = sharp(input, { density: 144, limitInputPixels: false, unlimited: true })
    .resize(1600, 960, { fit: 'contain', background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .grayscale();
  if (REPAIR_SEAMS.has(slug)) img = await repairVerticalSeams(img);
  // Held artwork is converted but kept out of public/ so it is never served.
  const outDir = MAP[file].hold ? path.resolve('design/screens-held') : OUT;
  await mkdir(outDir, { recursive: true });
  await rm(path.join(MAP[file].hold ? OUT : path.resolve('design/screens-held'), `${slug}.webp`), { force: true });
  const out = path.join(outDir, `${slug}.webp`);
  const info = await img.clone().webp({ quality: 86, effort: 6 }).toFile(out);
  if (PREVIEW) await img.clone().jpeg({ quality: 80 }).toFile(path.join(PREVIEW, `${slug}.jpg`));
  console.log(`${file.padEnd(26)} → screens/${slug}.webp  ${(info.size / 1024).toFixed(0)} KB`);
}
await rm(TMP, { recursive: true, force: true });

// Manifest read by the 3D display (src/components/three/screens.ts)
const manifest = Object.fromEntries(FEATURE_ORDER.map((f) => [f, []]));
for (const [file, e] of Object.entries(MAP)) {
  if (e.hold || !files.includes(file)) continue;
  manifest[e.feature].push(`/screens/${e.slug}.webp`);
}
await writeFile(path.resolve('src/components/three/screens.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('wrote src/components/three/screens.json');
