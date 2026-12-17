'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import gsap from 'gsap';
import { DeviceModel, useEink, type PartName } from './DeviceModel';
import { StudioLights } from './Stage';
import { DimensionLine } from './Dimensions';
import { DIM, standingPose } from './dims';
import type { ScreenSpec } from './eink';

const FLOOR_Y = -8.6;

/** Assembly loop, seconds: hold assembled, drift apart, hold apart, come back together. */
const LOOP = { hold: 1.6, move: 3.6, apart: 1.8 };
const LOOP_LEN = LOOP.hold + LOOP.move + LOOP.apart + LOOP.move;
const sine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
function loopValue(t: number) {
  let k = t % LOOP_LEN;
  if (k < LOOP.hold) return 0;
  k -= LOOP.hold;
  if (k < LOOP.move) return sine(k / LOOP.move);
  k -= LOOP.move;
  if (k < LOOP.apart) return 1;
  k -= LOOP.apart;
  return 1 - sine(k / LOOP.move);
}

export type ViewName = 'front' | 'rear' | 'left' | 'right' | 'top' | 'bottom' | 'threeQuarter' | 'rearThreeQuarter' | 'inside';

export const VIEW_POSITIONS: Record<ViewName, [number, number, number]> = {
  front: [0, 0, 34],
  rear: [0, 0, -34],
  left: [-34, 0, 0.01],
  right: [34, 0, 0.01],
  top: [0, 34, 0.6],
  bottom: [0, -34, 0.6],
  threeQuarter: [18, 7, 26],
  rearThreeQuarter: [-20, 6, -24],
  /** Exploded view: from the front-left, so the layers spread behind the frame are all visible. */
  inside: [-40, 13, 27],
};
/** Orbit target per view (default: the device centre). The exploded parts spread backwards. */
const VIEW_TARGETS: Partial<Record<ViewName, [number, number, number]>> = { inside: [0, 0, -5] };

export function CameraRig({ view, nonce, distanceScale = 1, reduced }: { view: ViewName; nonce: number; distanceScale?: number; reduced?: boolean }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: OrbitControlsImpl | null };
  useEffect(() => {
    const [tx, ty, tz] = VIEW_TARGETS[view] ?? [0, 0, 0];
    const [x, y, z] = VIEW_POSITIONS[view].map((v, i) => v * distanceScale + [tx, ty, tz][i]);
    const target = controls?.target ?? new THREE.Vector3();
    if (reduced) {
      camera.position.set(x, y, z);
      target.set(tx, ty, tz);
      controls?.update();
      return;
    }
    const tw = gsap.to(camera.position, { x, y, z, duration: 1.2, ease: 'power3.inOut', onUpdate: () => controls?.update() });
    const tt = gsap.to(target, { x: tx, y: ty, z: tz, duration: 1.2, ease: 'power3.inOut' });
    return () => {
      tw.kill();
      tt.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, nonce, controls]);
  return null;
}

/** Website zoom buttons: dolly the camera along its current direction. */
function ZoomBridge({ cmd }: { cmd?: { factor: number; nonce: number } }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: OrbitControlsImpl | null };
  useEffect(() => {
    if (!cmd || cmd.nonce === 0) return;
    const target = controls?.target ?? new THREE.Vector3();
    const dir = camera.position.clone().sub(target);
    const len = THREE.MathUtils.clamp(dir.length() * cmd.factor, 12, 70);
    const dest = target.clone().add(dir.setLength(len));
    const tw = gsap.to(camera.position, { x: dest.x, y: dest.y, z: dest.z, duration: 0.6, ease: 'power2.out', onUpdate: () => controls?.update() });
    return () => {
      tw.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd?.nonce]);
  return null;
}

/* ---------------------------------- Hotspots ---------------------------------- */

export interface HotspotDef {
  id: string;
  title: string;
  text: string;
  position: [number, number, number];
  normal: [number, number, number];
}

export const HOTSPOTS: HotspotDef[] = [
  { id: 'wood', title: 'Wooden Frame', text: 'Natural wooden construction with a warm, timeless aesthetic.', position: [-8.55, 5.55, DIM.d / 2 + 0.02], normal: [0, 0, 1] },
  { id: 'screen', title: 'E-Ink Screen', text: 'A monochrome, paper-like display for a clean and distraction-free visual experience.', position: [3.2, 2.6, 0.5], normal: [0, 0, 1] },
  { id: 'usb', title: 'USB-C Port', text: 'Convenient USB-C connectivity.', position: [-DIM.w / 2 - 0.1, DIM.usb.y, 0], normal: [-1, 0, 0] },
  { id: 'stand', title: 'Aluminium Kickstand', text: 'A foldable stand designed for a comfortable viewing angle.', position: [0, -1.8, -DIM.d / 2 - 0.5], normal: [0, 0, -1] },
  { id: 'profile', title: 'Slim Profile', text: 'An elegant 15 mm form factor.', position: [DIM.w / 2 + 0.05, 3.2, 0], normal: [1, 0, 0] },
];

function Hotspot({ h, active, onSelect, onClose }: { h: HotspotDef; active: boolean; onSelect: () => void; onClose: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const n = useRef(new THREE.Vector3(...h.normal));
  const p = useRef(new THREE.Vector3(...h.position));
  const tmp = useRef(new THREE.Vector3());
  useFrame(({ camera }) => {
    if (!el.current) return;
    tmp.current.copy(camera.position).sub(p.current).normalize();
    const facing = tmp.current.dot(n.current);
    const o = THREE.MathUtils.clamp((facing - 0.05) * 4, 0, 1);
    el.current.style.opacity = String(o);
    el.current.style.pointerEvents = o > 0.3 ? 'auto' : 'none';
  });
  return (
    <Html position={h.position} zIndexRange={[30, 0]} style={{ transform: 'translate(-50%, -50%)' }}>
      <div ref={el} className="relative transition-opacity duration-300">
        <button
          type="button"
          onClick={active ? onClose : onSelect}
          aria-expanded={active}
          aria-label={`${h.title}: ${active ? 'hide' : 'show'} details`}
          className="group relative grid h-7 w-7 place-items-center rounded-full bg-paper/90 shadow-lift ring-1 ring-walnut/40 backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walnut"
        >
          <span className="absolute inset-0 animate-ping-slow rounded-full ring-1 ring-walnut/40" aria-hidden />
          <span className={`block h-2 w-2 rounded-full bg-walnut transition-transform ${active ? 'scale-150' : ''}`} />
        </button>
        {active && (
          <div className="absolute left-9 top-1/2 w-60 -translate-y-1/2 rounded-2xl bg-paper/95 p-4 text-left shadow-lift ring-1 ring-stone backdrop-blur">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-walnut">{h.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-charcoal">{h.text}</p>
          </div>
        )}
      </div>
    </Html>
  );
}

/* ----------------------------------- Viewer ----------------------------------- */

export interface ViewerSceneProps {
  spec: ScreenSpec;
  view: ViewName;
  viewNonce: number;
  standOpen: boolean;
  /** Stand the device on a surface when the kickstand is open. */
  standOnSurface?: boolean;
  hotspots?: boolean;
  dimensions?: 'none' | 'auto';
  explode?: number;
  /** Assemble and disassemble on a slow, endless loop (replaces `explode` while on). */
  loopExplode?: boolean;
  highlight?: PartName | null;
  autoRotate?: boolean;
  zoom?: boolean;
  reduced?: boolean;
  distanceScale?: number;
  zoomCmd?: { factor: number; nonce: number };
}

export function ViewerScene({
  spec, view, viewNonce, standOpen, standOnSurface = false, hotspots = false, dimensions = 'none',
  explode = 0, loopExplode = false, highlight = null, autoRotate = false, zoom = true, reduced = false, distanceScale = 1, zoomCmd,
}: ViewerSceneProps) {
  const explodeNow = useRef(explode);
  const loopClock = useRef(0);
  const sway = useRef<THREE.Group>(null);
  const screen = useEink(spec);
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  // Wheel-zoom only after the visitor engages with the model, so page scrolling is never hijacked.
  const { gl } = useThree();
  const [engaged, setEngaged] = useState(false);
  useEffect(() => {
    const el = gl.domElement;
    const on = () => setEngaged(true);
    const off = () => setEngaged(false);
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerleave', off);
    return () => {
      el.removeEventListener('pointerdown', on);
      el.removeEventListener('pointerleave', off);
    };
  }, [gl]);
  const pose = standingPose(20);
  const holder = useRef<THREE.Group>(null);
  const standing = standOpen && standOnSurface;

  useFrame((_, dt) => {
    // explode: a slow loop (hold assembled → drift apart → hold → come together), or ease to the prop
    let target = explode;
    if (loopExplode) {
      if (reduced) target = 0.85;
      else {
        loopClock.current += Math.min(dt, 0.1);
        target = loopValue(loopClock.current);
      }
    } else loopClock.current = 0;
    explodeNow.current = reduced ? target : THREE.MathUtils.damp(explodeNow.current, target, loopExplode ? 6 : 3.2, dt);
    if (sway.current) {
      const swayTarget = loopExplode && !reduced ? Math.sin(loopClock.current * 0.32) * 0.16 : 0;
      sway.current.rotation.y = THREE.MathUtils.damp(sway.current.rotation.y, swayTarget, 2.5, dt);
    }
    if (!holder.current) return;
    const targetRot = standing ? pose.rotX : 0;
    const targetY = standing ? FLOOR_Y + pose.y : 0;
    holder.current.rotation.x = THREE.MathUtils.damp(holder.current.rotation.x, targetRot, 5, dt);
    holder.current.position.y = THREE.MathUtils.damp(holder.current.position.y, targetY, 5, dt);
  });

  const v = view;
  const showDims = dimensions === 'auto' && explode < 0.05 && !loopExplode;
  const z = DIM.d / 2, hw = DIM.w / 2, hh = DIM.h / 2;
  return (
    <>
      <StudioLights floorY={FLOOR_Y} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={zoom && engaged}
        enableDamping
        dampingFactor={0.08}
        minDistance={12}
        maxDistance={70}
        autoRotate={autoRotate && !reduced}
        autoRotateSpeed={0.6}
      />
      <CameraRig view={view} nonce={viewNonce} reduced={reduced} distanceScale={distanceScale} />
      <ZoomBridge cmd={zoomCmd} />
      <group ref={holder}>
        <group ref={sway}>
          <DeviceModel screen={screen} standAngle={standOpen ? pose.standAngle : 0} explodeRef={explodeNow} highlight={highlight} />
        </group>
        {hotspots &&
          HOTSPOTS.map((h) => (
            <Hotspot key={h.id} h={h} active={activeHotspot === h.id} onSelect={() => setActiveHotspot(h.id)} onClose={() => setActiveHotspot(null)} />
          ))}
        {dimensions === 'auto' && (
          <group visible={showDims}>
            <DimensionLine visible={v === 'front' || v === 'rear' || v === 'top' || v === 'bottom'} from={[-hw, hh + 1.2, z]} to={[hw, hh + 1.2, z]} label="185 mm" tick={[0, 0.3, 0]} />
            <DimensionLine visible={v === 'front' || v === 'rear'} from={[-hw - 1.2, -hh, z]} to={[-hw - 1.2, hh, z]} label="125 mm" tick={[0.3, 0, 0]} />
            <DimensionLine visible={v === 'left' || v === 'right'} from={[0, hh + 1.2, -z]} to={[0, hh + 1.2, z]} label="15 mm" tick={[0, 0.3, 0]} />
            <DimensionLine visible={v === 'left' || v === 'right'} from={[0, -hh, z + 1.6]} to={[0, hh, z + 1.6]} label="125 mm" tick={[0, 0, 0.3]} />
            <DimensionLine visible={v === 'top' || v === 'bottom'} from={[hw + 1.2, 0, -z]} to={[hw + 1.2, 0, z]} label="15 mm" tick={[0.3, 0, 0]} />
            <DimensionLine visible={v === 'front'} from={[-DIM.screenW / 2, DIM.screenCY - DIM.screenH / 2 - 0.6, z]} to={[DIM.screenW / 2, DIM.screenCY - DIM.screenH / 2 - 0.6, z]} label="Screen ≈ 160 mm" tick={[0, 0.2, 0]} />
            <DimensionLine visible={v === 'rear' && !standOpen} from={[-DIM.stand.w / 2, DIM.hingeY + 0.9, -z - 0.4]} to={[DIM.stand.w / 2, DIM.hingeY + 0.9, -z - 0.4]} label="Stand 110.5 mm" tick={[0, 0.2, 0]} />
          </group>
        )}
      </group>
    </>
  );
}
