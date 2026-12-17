/**
 * The homepage film: ten chapters on one pinned 3D scene, driven by scroll (chapter 1's opening
 * plays once on load). Everything that moves is described here as keyframes so the film can be
 * tuned without touching the rendering code.
 */
import { DIM, standingPose } from '../three/dims';
import type { ScreenSpec } from '../three/eink';

export const FLOOR_Y = -7.5;
const STAND = standingPose(20);
const TAU = Math.PI * 2;

export interface Chapter {
  id: string;
  /** Relative scroll length. */
  weight: number;
  /** Where in the chapter an in-page link (#id) should land, 0–1. */
  anchorAt: number;
}

export const CHAPTERS: Chapter[] = [
  { id: 'top', weight: 0.7, anchorAt: 0 }, // 1 opening + hero
  { id: 'features', weight: 1.3, anchorAt: 0.45 }, // 2 one product, multiple possibilities
  { id: 'world-clock', weight: 1.1, anchorAt: 0.72 }, // 3
  { id: 'flip-clock', weight: 1.0, anchorAt: 0.45 }, // 4
  { id: 'scores', weight: 1.0, anchorAt: 0.45 }, // 5
  { id: 'photos', weight: 1.1, anchorAt: 0.45 }, // 6
  { id: 'wallpapers', weight: 1.2, anchorAt: 0.3 }, // 7
  { id: 'message', weight: 1.2, anchorAt: 0.5 }, // 8
  { id: 'design', weight: 2.8, anchorAt: 0.04 }, // 9 design & craftsmanship
  { id: 'make-it-yours', weight: 1.0, anchorAt: 0.6 }, // 10 transition into the store
];

export const TOTAL_WEIGHT = CHAPTERS.reduce((s, c) => s + c.weight, 0);
export const CHAPTER_START: number[] = CHAPTERS.reduce<number[]>((a, c, i) => (a.push(i === 0 ? 0 : a[i - 1] + CHAPTERS[i - 1].weight / TOTAL_WEIGHT), a), []);
export const chapterLength = (i: number) => CHAPTERS[i].weight / TOTAL_WEIGHT;

/** Global progress (0–1) → chapter index + local progress within it. */
export function locate(p: number) {
  let i = CHAPTERS.length - 1;
  while (i > 0 && p < CHAPTER_START[i]) i--;
  return { i, t: Math.min(1, Math.max(0, (p - CHAPTER_START[i]) / chapterLength(i))) };
}
export const at = (chapter: number, t: number) => CHAPTER_START[chapter] + chapterLength(chapter) * t;

/* ----------------------------------- poses ----------------------------------- */

export interface Pose {
  /** Camera distance from its target, azimuth and elevation (radians) around the target. */
  dist: number; az: number; el: number;
  /** Camera target. */
  lx: number; ly: number; lz: number;
  /** 0 = product centred; 1 = product moved aside to leave room for text. */
  side: number;
  /** Device rotation (yaw, then tilt) and height. */
  ry: number; rx: number; py: number;
  /** Kickstand: 0 closed → 1 at its standing angle. */
  stand: number;
  /** Background: 0 = plain ivory → 1 = studio. */
  studio: number;
}

const BASE: Pose = { dist: 44, az: 0, el: 0.04, lx: 0, ly: 0, lz: 0, side: 0, ry: 0, rx: 0, py: 0, stand: 0, studio: 0 };
const HERO: Partial<Pose> = { dist: 52, ly: -4, el: 0.05 };
const STANDING: Partial<Pose> = { stand: 1, rx: STAND.rotX, py: FLOOR_Y + STAND.y, ly: FLOOR_Y + STAND.y + 0.6 };
const SCREEN_Y = DIM.screenCY;
const SIDE_X = -DIM.w / 2; // the left side carries the power button and USB-C
/** Close-up of the left side, turned slightly so a sliver of the wooden front stays in view. */
const SIDE_YAW = Math.PI / 2 - 0.3;
const SIDE_FACE = { x: SIDE_X * Math.cos(SIDE_YAW), z: -SIDE_X * Math.sin(SIDE_YAW) };

type Key = [chapter: number, t: number, pose: Partial<Pose>];

/**
 * Keyframes in film order. Values carry forward until changed.
 * Motion between keys is a monotone spline, so the camera glides through a key instead of
 * stopping at it; it only comes to rest where a value turns around or is held.
 */
const KEYS: Key[] = [
  // 1 · Hero: the product settles front-facing above the headline
  [0, 0, HERO],
  [0, 0.55, HERO],
  // 2 · One product, multiple possibilities: camera moves back, ivory becomes a studio
  [1, 0.5, { dist: 60, ly: 1.6, studio: 1 }],
  [1, 0.8, { dist: 58, ly: 1.2 }],
  [1, 1.0, { dist: 44, ly: 0.4 }],
  // 3 · World Clock: in towards the screen, the clock appears, then the product moves aside
  [2, 0.3, { dist: 20, ly: SCREEN_Y, el: 0.0 }],
  [2, 0.52, { dist: 19.5 }],
  [2, 0.86, { dist: 41, ly: 0, el: 0.04, side: 1, ry: -0.14 }],
  // 4–7 · Flip Clock, Scores, Photos, Wallpapers: one slow, continuous turn across all four
  [3, 1.0, { ry: -0.07, dist: 41.5 }],
  [4, 1.0, { ry: 0.0, dist: 42 }],
  [5, 1.0, { ry: 0.07, dist: 42 }],
  [6, 1.0, { ry: 0.12, dist: 41 }],
  // 8 · Message: square on for the typing, then ease back
  [7, 0.3, { ry: 0, dist: 39.5 }],
  [7, 0.75, { dist: 39.5 }],
  [7, 1.0, { dist: 44, el: 0.07 }],
  // 9 · Design & craftsmanship (product stays to the right of the text throughout)
  [8, 0.12, { ry: 0, el: 0.05 }], // front: natural wooden frame
  [8, 0.26, { ry: Math.PI / 2 - 0.42, dist: 38, el: 0.03 }], // side: slim 15 mm profile
  [8, 0.36, { ry: SIDE_YAW, dist: 17, lx: SIDE_FACE.x, lz: SIDE_FACE.z, ly: 0.8, side: 0.4 }], // power button + USB-C close-up
  [8, 0.46, { ry: SIDE_YAW, dist: 17 }],
  [8, 0.6, { ry: Math.PI, dist: 42, lx: 0, lz: 0, ly: 0, el: 0.06, side: 1 }], // rear panel
  [8, 0.68, { ry: Math.PI }],
  [8, 0.78, { ry: Math.PI * 0.84, stand: 1, dist: 38 }], // kickstand opens
  [8, 0.88, { ...STANDING, ry: Math.PI * 1.3, dist: 42, el: 0.12 }], // standing at its viewing angle
  [8, 1.0, { ...STANDING, ry: TAU, dist: 44, el: 0.08 }], // back to the front
  // 10 · Make it yours: camera eases back, product settles centred
  [9, 0.55, { side: 0, dist: 54, el: 0.06, ly: FLOOR_Y + STAND.y - 2.2 }],
  [9, 1.0, {}],
];

const FIELDS = Object.keys(BASE) as (keyof Pose)[];

/** Monotone cubic (Fritsch–Butland) through keyed poses: continuous velocity, no overshoot. */
function buildTrack(points: { p: number; pose: Pose }[]) {
  const n = points.length;
  const tangents = points.map(() => ({ ...BASE }));
  for (const f of FIELDS) {
    const d: number[] = [];
    for (let k = 0; k < n - 1; k++) d.push((points[k + 1].pose[f] - points[k].pose[f]) / (points[k + 1].p - points[k].p));
    for (let k = 0; k < n; k++) {
      if (k === 0 || k === n - 1) { tangents[k][f] = 0; continue; }
      const a = d[k - 1], b = d[k];
      tangents[k][f] = a * b > 0 ? (2 * a * b) / (a + b) : 0;
    }
  }
  return (p: number): Pose => {
    if (p <= points[0].p) return points[0].pose;
    if (p >= points[n - 1].p) return points[n - 1].pose;
    let k = 0;
    while (k < n - 2 && p > points[k + 1].p) k++;
    const A = points[k], B = points[k + 1];
    const h = B.p - A.p, t = (p - A.p) / h, t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    const o = { ...A.pose };
    for (const f of FIELDS) o[f] = h00 * A.pose[f] + h10 * h * tangents[k][f] + h01 * B.pose[f] + h11 * h * tangents[k + 1][f];
    return o;
  };
}

/** Accumulate partial keys into full poses; keys at the same position merge. */
function resolve(keys: [number, Partial<Pose>][]) {
  let cur = { ...BASE };
  const out: { p: number; pose: Pose }[] = [];
  for (const [p, d] of keys) {
    cur = { ...cur, ...d };
    const last = out[out.length - 1];
    if (last && Math.abs(last.p - p) < 1e-6) last.pose = cur;
    else out.push({ p, pose: cur });
  }
  return out;
}

export const poseAt = buildTrack(resolve(KEYS.map(([c, t, d]) => [at(c, t), d])));

/* --------------------------- opening (time-based) --------------------------- */

export const INTRO_SECONDS = 11;
const CORNER = { x: DIM.w / 2 - 1.6, y: DIM.h / 2 - 1.5, z: DIM.d / 2 };
/**
 * Opening sequence, t = 0–1 over INTRO_SECONDS, shot like a product film: out of darkness, a macro
 * pass along the wooden frame, across the screen as it wakes, then a long pull-back as the lights
 * come up. Ends exactly on the hero pose.
 */
const INTRO_KEYS: [number, Partial<Pose>][] = [
  [0.0, { dist: 7, az: 0.8, el: 0.24, lx: CORNER.x, ly: CORNER.y, lz: CORNER.z }], // macro: corner of the frame
  [0.24, { dist: 8.5, az: 0.42, el: 0.12, lx: CORNER.x - 4.5, ly: CORNER.y + 0.2 }], // slide along the top edge
  [0.44, { dist: 21, az: -0.2, el: 0.04, lx: 0, ly: SCREEN_Y, lz: CORNER.z }], // across the screen as it wakes
  [0.62, { dist: 30, az: -0.36, el: 0.05, ly: 0, lz: 0 }], // the whole front, turned
  [0.84, { ...HERO, dist: 58, az: -0.06 }], // long pull-back, lights up
  [1.0, { ...HERO, az: 0 }],
];
export const introPose = buildTrack(resolve(INTRO_KEYS));
/** When, during the opening, the screen wakes up and shows the mark. */
export const INTRO_SCREEN_ON = 0.36;

/* --------------------------------- screen --------------------------------- */

/** What the E-Ink screen shows at a point in the film. */
export function screenAt(p: number): ScreenSpec {
  const { i, t } = locate(p);
  switch (i) {
    case 0: case 1: return { mode: 'brand' };
    case 2: return t < 0.16 ? { mode: 'brand' } : { mode: 'worldclock' };
    case 3: return { mode: 'flipclock' };
    case 4: return { mode: 'sports' };
    case 5: return { mode: 'photos' };
    case 6: return { mode: 'wallpapers', index: 0 };
    case 7: return t < 0.12 ? { mode: 'blank' } : { mode: 'message' };
    case 8: return { mode: 'message' };
    default: return { mode: 'brand' };
  }
}
export const screenKey = (s: ScreenSpec) => `${s.mode}:${s.index ?? 0}`;

/* ------------------------------ layout helpers ------------------------------ */

export const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Fade in over [a, a+f], out over [b-f, b] (chapter-local t). */
export const window01 = (t: number, a: number, b: number, f = 0.08) => smooth(a, a + f, t) * (1 - smooth(b - f, b, t));
