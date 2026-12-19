'use client';
import * as THREE from 'three';

/** Deterministic PRNG so the wood grain is identical on every load. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let woodCache: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;

/** Procedural walnut: long flowing grain along X, soft cathedral figure, pores. */
export function getWoodTextures() {
  if (woodCache) return woodCache;
  const mobile = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  // drawn in 2048 × 1024 units; phones get a half-size canvas (same look, a quarter of the GPU memory)
  const W = 2048, H = 1024, S = mobile ? 0.5 : 1;
  const c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const ctx = c.getContext('2d')!;
  ctx.scale(S, S);
  const b = document.createElement('canvas');
  b.width = W * S; b.height = H * S;
  const bctx = b.getContext('2d')!;
  bctx.scale(S, S);
  const rnd = mulberry32(7);

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#8a5d40');
  g.addColorStop(0.5, '#7a4f35');
  g.addColorStop(1, '#86593d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, W, H);

  // Grain lines
  const lines = 260;
  for (let i = 0; i < lines; i++) {
    const y0 = (i / lines) * H + rnd() * 6;
    const amp = 6 + rnd() * 18;
    const freq = 0.0015 + rnd() * 0.003;
    const phase = rnd() * Math.PI * 2;
    const dark = rnd();
    const alpha = 0.05 + dark * 0.16;
    const width = 0.6 + rnd() * 2.2;
    ctx.strokeStyle = dark > 0.75 ? `rgba(52,30,18,${alpha + 0.08})` : `rgba(70,42,26,${alpha})`;
    ctx.lineWidth = width;
    bctx.strokeStyle = `rgba(30,30,30,${alpha * 1.6})`;
    bctx.lineWidth = width;
    ctx.beginPath(); bctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1 + phase * 2) * amp * 0.25;
      if (x === 0) { ctx.moveTo(x, y); bctx.moveTo(x, y); } else { ctx.lineTo(x, y); bctx.lineTo(x, y); }
    }
    ctx.stroke(); bctx.stroke();
  }
  // Cathedral figure
  for (let k = 0; k < 7; k++) {
    const cx = rnd() * W, cy = rnd() * H;
    for (let r = 0; r < 14; r++) {
      ctx.strokeStyle = `rgba(60,35,20,${0.035 + rnd() * 0.04})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 120 + r * 26, 10 + r * 6, 0, Math.PI * 0.05, Math.PI * 0.95);
      ctx.stroke();
    }
  }
  // Pores and light flecks
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * W, y = rnd() * H;
    const l = rnd();
    ctx.fillStyle = l > 0.5 ? `rgba(40,22,12,${0.12 + rnd() * 0.15})` : `rgba(180,130,95,${0.05 + rnd() * 0.06})`;
    ctx.fillRect(x, y, 1 + rnd() * 3, 1);
    if (l > 0.5) { bctx.fillStyle = 'rgba(0,0,0,0.25)'; bctx.fillRect(x, y, 2, 1); }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = mobile ? 4 : 8;
  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  woodCache = { map, bump };
  return woodCache;
}

/**
 * Engraving for the lower bezel: the G mark from the brand logo beside a spaced wordmark.
 * Used as an alpha map (white = engraved). The mark image arrives asynchronously.
 */
export function makeLogoTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 160;
  const ctx = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  const draw = (mark: HTMLImageElement | null) => {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const brand = getComputedStyle(document.documentElement).getPropertyValue('--font-brand').trim() || '"Helvetica Neue", Arial, sans-serif';
    ctx.font = `500 78px ${brand}`;
    ctx.letterSpacing = '22px';
    const text = 'GREYDISP';
    const tw = ctx.measureText(text).width;
    const mh = 104, mw = mark ? (mark.width / mark.height) * mh : 0;
    const gap = mark ? 36 : 0;
    const x0 = (c.width - (mw + gap + tw)) / 2;
    if (mark) {
      // tint the mark white for the alpha map
      ctx.save();
      ctx.drawImage(mark, x0, (c.height - mh) / 2, mw, mh);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillRect(x0, 0, mw, c.height);
      ctx.restore();
    }
    ctx.fillText(text, x0 + mw + gap, c.height / 2 + 4);
    ctx.letterSpacing = '0px';
    t.needsUpdate = true;
  };
  draw(null);
  const img = new Image();
  img.onload = () => document.fonts.ready.then(() => draw(img));
  img.src = '/brand/mark-ink.png';
  return t;
}
