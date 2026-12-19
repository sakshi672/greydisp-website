'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DeviceModel } from '../three/DeviceModel';
import { StudioLights } from '../three/Stage';
import { EinkScreen, preloadScreens } from '../three/eink';
import { DIM, standingPose } from '../three/dims';
import { FLOOR_Y, INTRO_SCREEN_ON, introPose, locate, poseAt, screenAt, screenKey, window01, type Pose } from './choreography';

export interface FilmState {
  /** Smoothed scroll progress through the film, 0–1. */
  progress: number;
  /** Opening sequence progress 0–1. */
  intro: number;
  /** How much the opening controls the scene (1 while it plays, eases to 0 when it hands over to scroll). */
  introMix: number;
  /** Where the screen centre is in the viewport (fractions) and how wide the screen appears (fraction of width). */
  sx: number; sy: number; sw: number;
  /** Current pose (read by the DOM overlay). */
  pose: Pose | null;
}

export const newFilmState = (): FilmState => ({ progress: 0, intro: 1, introMix: 0, sx: 0.5, sy: 0.45, sw: 0.3, pose: null });

const STAND_ANGLE = standingPose(20).standAngle;
const SIDE_X = -DIM.w / 2 - 0.06;
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smoothstep = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The reference framing every screen must show: a 1.75 : 1 view at a 30° vertical field of view (a laptop). */
const REF_ASPECT = 1.75;
const REF_TAN = Math.tan(THREE.MathUtils.degToRad(15));
/** Screen content changes only once the scroll has stayed in the new chapter this long (no flicker at boundaries). */
const SCREEN_SETTLE_MS = 160;
/** Slim navigation bar height on short (landscape phone) screens; keep in sync with Nav. */
const SHORT_NAV = 48;

/** Detail labels for chapter 9, attached to points on the model so they follow it as it turns. */
export const NOTES: { text: string; pos: [number, number, number]; from: number; to: number; flip?: boolean }[] = [
  { text: 'Natural wooden frame', pos: [-DIM.w / 2 + 0.3, DIM.h / 2 - 1.2, DIM.d / 2], from: 0.03, to: 0.2, flip: true },
  { text: 'Slim 15 mm profile', pos: [SIDE_X, -3.8, 0], from: 0.2, to: 0.33, flip: true },
  { text: 'Power button', pos: [SIDE_X, DIM.button.y, 0], from: 0.34, to: 0.5, flip: true },
  { text: 'USB-C', pos: [SIDE_X, DIM.usb.y - 0.2, 0], from: 0.34, to: 0.5, flip: true },
  { text: 'Matte rear panel', pos: [-4.5, 3.4, -DIM.d / 2 - 0.3], from: 0.55, to: 0.7 },
  { text: 'Integrated folding kickstand', pos: [0, -3.2, -DIM.d / 2 - 1.2], from: 0.73, to: 0.88 },
];

export function FilmScene({ state, narrow, lite = false, short = false, notes }: { state: { current: FilmState }; narrow: boolean; lite?: boolean; short?: boolean; notes: { current: (HTMLElement | null)[] } }) {
  const { camera, size } = useThree();
  const device = useRef<THREE.Group>(null);
  const stand = useRef(0);
  const lastKey = useRef('');
  const pendingKey = useRef({ key: '', since: 0 });
  const noteWidths = useRef<number[]>([]);
  const screen = useMemo(() => new EinkScreen({ mode: 'blank' }, { soft: true }), []);
  const v = useMemo(() => ({ look: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() }), []);

  useEffect(() => {
    preloadScreens(['brand', 'worldclock', 'flipclock', 'sports', 'photos', 'wallpapers', 'message']);
    return () => screen.dispose();
  }, [screen]);

  useFrame(() => {
    const s = state.current;
    let pose = poseAt(s.progress);
    if (s.introMix > 0.0001) {
      const ip = introPose(s.intro);
      const m = s.introMix;
      const mixed = { ...pose };
      (Object.keys(pose) as (keyof Pose)[]).forEach((k) => {
        const d = k === 'ry' ? wrapAngle(ip.ry - pose.ry) : ip[k] - pose[k];
        mixed[k] = pose[k] + d * m;
      });
      pose = mixed;
    }
    s.pose = pose;

    // Composition: on wide screens the product moves right to make room for text on the left;
    // on narrow screens it sits higher (text below) and the camera pulls back so it still fits.
    // The sideways offset is a fixed share of the visible width, so the product lands in the same
    // place (centre ≈ 69% across) on every laptop and desktop shape and never reaches the text.
    //
    // Every screen shows at least what a laptop shows (the reference frame), in portrait and landscape,
    // so the opening and the close-ups are never cropped. On portrait phones only the wide shots may trim
    // the empty sides of that frame (down to 70% of its width) so the product doesn't become tiny.
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const refH = pose.dist * REF_TAN, refW = refH * REF_ASPECT;
    const k = narrow ? 1 - 0.3 * smoothstep(25, 40, pose.dist) : 1;
    // landscape phones: the reference frame fits in the space below the navigation bar
    const navShare = short ? Math.min(0.3, SHORT_NAV / Math.max(1, size.height)) : 0;
    const d = Math.max(refH / tanHalf, (refW * k) / (tanHalf * aspect)) / (1 - navShare);
    const halfW = d * tanHalf * aspect;
    // depth range follows the camera distance (keeps depth precision high on phones: no screen flicker)
    const near = Math.max(0.5, d * 0.08);
    if (Math.abs(cam.near - near) > near * 0.02) { cam.near = near; cam.updateProjectionMatrix(); }
    // landscape phones keep the product to the right of the text throughout, centred in the space below the nav
    const side = short ? 1 : pose.side;
    const ox = narrow ? 0 : -0.38 * halfW * side;
    const oy = narrow ? -3 - 1.6 * pose.side : short ? d * tanHalf * navShare : 0;
    v.look.set(pose.lx + ox, pose.ly + oy, pose.lz);
    camera.position.set(
      v.look.x + d * Math.sin(pose.az) * Math.cos(pose.el),
      v.look.y + d * Math.sin(pose.el),
      v.look.z + d * Math.cos(pose.az) * Math.cos(pose.el),
    );
    camera.lookAt(v.look);
    camera.updateMatrixWorld();

    if (device.current) {
      device.current.rotation.order = 'YXZ';
      device.current.rotation.set(pose.rx, pose.ry, 0);
      device.current.position.y = pose.py;
      device.current.updateMatrixWorld();
      // where the screen is on the page (for the chapter-2 elements that fly into it)
      v.a.set(0, DIM.screenCY, DIM.d / 2).applyMatrix4(device.current.matrixWorld).project(camera);
      v.b.set(DIM.screenW / 2, DIM.screenCY, DIM.d / 2).applyMatrix4(device.current.matrixWorld).project(camera);
      s.sx = (v.a.x + 1) / 2;
      s.sy = (1 - v.a.y) / 2;
      s.sw = Math.abs(v.b.x - v.a.x);
    }
    stand.current = pose.stand * STAND_ANGLE;

    // screen content
    const spec = s.introMix > 0.5 ? { mode: s.intro < INTRO_SCREEN_ON ? ('blank' as const) : ('brand' as const) } : screenAt(s.progress);
    const key = screenKey(spec);
    if (key !== lastKey.current) {
      const now = performance.now();
      if (pendingKey.current.key !== key) pendingKey.current = { key, since: now };
      if (s.introMix > 0.5 || !lastKey.current || now - pendingKey.current.since > SCREEN_SETTLE_MS) {
        lastKey.current = key;
        screen.setSpec(spec);
      }
    }
    screen.tick();

    // chapter 9 detail labels (DOM elements outside the canvas, placed at the projected points)
    const { i, t } = locate(s.progress);
    NOTES.forEach((n, k) => {
      const el = notes.current[k];
      if (!el || !device.current) return;
      const o = s.introMix < 0.5 && i === 8 ? window01(t, n.from, n.to, 0.03) : 0;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      if (o > 0.01) {
        v.a.set(...n.pos).applyMatrix4(device.current.matrixWorld).project(camera);
        let x = ((v.a.x + 1) / 2) * size.width, y = ((1 - v.a.y) / 2) * size.height;
        // keep the whole label on screen (on phones the model's edges come close to the screen edges)
        const w = noteWidths.current[k] || (noteWidths.current[k] = el.offsetWidth);
        const pad = 10;
        x = n.flip ? Math.min(Math.max(x, w + pad), size.width - pad) : Math.min(Math.max(x, pad), size.width - w - pad);
        y = Math.min(Math.max(y, 72), size.height - 24);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(${n.flip ? '-100%' : '0'}, -50%)`;
      }
    });
  });

  return (
    <>
      <StudioLights floorY={FLOOR_Y} shadowOpacity={0.3} shadows={!lite} />
      <group ref={device}>
        <DeviceModel screen={screen} standAngleRef={stand} standDamping={false} />
      </group>
    </>
  );
}
