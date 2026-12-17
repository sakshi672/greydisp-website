// Builds web brand assets from the supplied logo (design/brand/logo-source.jpg, 1024², off-white background):
//   public/brand/mark.png        — the G mark in its original colours, transparent background
//   public/brand/mark-light.png  — single-colour light version for dark backgrounds
//   public/brand/mark-ink.png    — single-colour version used as an alpha mask (engraving on the 3D device)
//   public/brand/lockup.png      — mark + wordmark exactly as supplied, transparent background
//   src/app/icon.png, src/app/apple-icon.png — favicons
// Run: npm run brand
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const SRC = 'design/brand/logo-source.jpg';
const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;

// Background colour: median of the four corners.
const corner = (x, y) => [0, 1, 2].map((k) => data[(y * W + x) * 3 + k]);
const bg = [corner(8, 8), corner(W - 9, 8), corner(8, H - 9), corner(W - 9, H - 9)]
  .reduce((a, c) => a.map((v, k) => v + c[k] / 4), [0, 0, 0]);

// Colour-to-alpha against the background (keeps anti-aliased edges clean).
const rgba = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const c = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  let a = 0;
  for (let k = 0; k < 3; k++) {
    // the logo is darker than its near-white background; anything lighter is JPEG noise
    const d = c[k] < bg[k] ? (bg[k] - c[k]) / bg[k] : 0;
    a = Math.max(a, d);
  }
  // The mark's lightest steel tone is ~37% darker than the background: treat anything past
  // a third of that as solid so the mark keeps its true colours on dark backgrounds too.
  a = Math.min(1, a * 3);
  if (a < 0.04) a = 0;
  for (let k = 0; k < 3; k++) rgba[i * 4 + k] = a > 0 ? Math.max(0, Math.min(255, Math.round((c[k] - bg[k] * (1 - a)) / a))) : 0;
  rgba[i * 4 + 3] = Math.round(a * 255);
}

function bbox(y0, y1) {
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
    if (rgba[(y * W + x) * 4 + 3] > 24) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  }
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

// The mark sits above the wordmark; find the empty band between them.
let split = Math.floor(H * 0.58);
for (let y = Math.floor(H * 0.5); y < Math.floor(H * 0.65); y++) {
  let ink = 0;
  for (let x = 0; x < W; x++) if (rgba[(y * W + x) * 4 + 3] > 24) ink++;
  if (ink === 0) { split = y; break; }
}
const markBox = bbox(0, split);
const allBox = bbox(0, H);
const pad = (b, p) => {
  const left = Math.max(0, b.left - p), top = Math.max(0, b.top - p);
  const right = Math.min(W, b.left + b.width + p), bottom = Math.min(H, b.top + b.height + p);
  return { left, top, width: right - left, height: bottom - top };
};
console.log('background', bg.map((v) => Math.round(v)).join(','), 'split', split, 'mark', markBox, 'all', allBox);

const full = () => sharp(rgba, { raw: { width: W, height: H, channels: 4 } });
await mkdir('public/brand', { recursive: true });

const mark = await full().extract(pad(markBox, 6)).png().toBuffer();
await sharp(mark).resize({ height: 256 }).png({ compressionLevel: 9 }).toFile('public/brand/mark.png');
await full().extract(pad(allBox, 8)).resize({ width: 900 }).png({ compressionLevel: 9 }).toFile('public/brand/lockup.png');

// Single-colour variants: keep shape + tonal steps in alpha, recolour.
async function mono(rgb, file, contrast = 1) {
  const { data: m, info: mi } = await sharp(mark).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(m.length);
  for (let i = 0; i < mi.width * mi.height; i++) {
    const lum = (m[i * 4] * 0.299 + m[i * 4 + 1] * 0.587 + m[i * 4 + 2] * 0.114) / 255;
    // darker parts of the mark become more opaque so the G's layering still reads in one colour
    const a = (m[i * 4 + 3] / 255) * Math.min(1, (1 - lum * 0.55) * contrast);
    out[i * 4] = rgb[0]; out[i * 4 + 1] = rgb[1]; out[i * 4 + 2] = rgb[2]; out[i * 4 + 3] = Math.round(a * 255);
  }
  await sharp(out, { raw: { width: mi.width, height: mi.height, channels: 4 } }).resize({ height: 256 }).png({ compressionLevel: 9 }).toFile(file);
}
await mono([245, 243, 239], 'public/brand/mark-light.png', 1.25);
await mono([0, 0, 0], 'public/brand/mark-ink.png', 1.25);

// Favicons: mark centred on a square
const square = async (size, file, bgc) => {
  const inner = await sharp(mark).resize({ width: Math.round(size * 0.74), height: Math.round(size * 0.74), fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: bgc } }).composite([{ input: inner, gravity: 'center' }]).png().toFile(file);
};
await square(64, 'src/app/icon.png', { r: 0, g: 0, b: 0, alpha: 0 });
await square(180, 'src/app/apple-icon.png', { r: 248, g: 249, b: 251, alpha: 1 });

console.log('background', bg.map((v) => Math.round(v)).join(','), 'mark', markBox, 'lockup', allBox);
