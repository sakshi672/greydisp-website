'use client';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { usePalette } from '../layout/usePalette';

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export function useIsMobile() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px), (pointer: coarse)');
    setM(mq.matches);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

/**
 * Studio lighting: soft key light, gentle rim, local light-formers for reflections (no network HDRI).
 * Follows the active palette: warm light for walnut palettes, neutral daylight for the cool one,
 * and darker surroundings (deeper reflections) for the dark palette.
 */
export function StudioLights({ shadows = true, floorY = -7.2, warm: warmProp = true, shadowOpacity = 0.38 }: { shadows?: boolean; floorY?: number; warm?: boolean; shadowOpacity?: number }) {
  const pal = usePalette();
  const warm = warmProp && pal.warmLight;
  const envBg = pal.dark ? '#262a31' : warm ? '#efe9e0' : '#e7ebef';
  return (
    <>
      <ambientLight intensity={pal.dark ? 0.22 : 0.35} color={warm ? '#fff6ea' : '#f4f8ff'} />
      <directionalLight
        position={[6, 10, 12]}
        intensity={pal.dark ? 1.9 : 1.6}
        color={warm ? '#fff2e0' : '#ffffff'}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-10, 4, -8]} intensity={pal.dark ? 0.9 : 0.6} color={warm ? '#ffe9d2' : '#e8f0ff'} />
      <Environment key={pal.id} resolution={256} frames={1}>
        <color attach="background" args={[envBg]} />
        <Lightformer form="rect" intensity={2.2} color={warm ? '#fff8ee' : '#ffffff'} position={[0, 6, 8]} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color={warm ? '#ffe8d0' : '#eef3fa'} position={[-9, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 6, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#ffffff" position={[9, 2, -4]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="ring" intensity={0.6} color="#fff" position={[0, -6, 0]} rotation-x={Math.PI / 2} scale={6} />
      </Environment>
      {shadows && <ContactShadows position={[0, floorY, 0]} opacity={pal.dark ? 0.7 : shadowOpacity} scale={40} blur={2.6} far={14} resolution={512} color={pal.shadow} />}
    </>
  );
}

/**
 * Mounts a WebGL canvas only while it is near the viewport (keeps the number of
 * live GL contexts low and saves battery on mobile).
 */
export function LazyCanvas({
  children,
  className = '',
  camera = { position: [0, 0, 32], fov: 30 },
  shadows = true,
  dpr,
  eager = false,
  label,
  frameloop = 'always',
}: {
  children: ReactNode;
  className?: string;
  camera?: { position: [number, number, number]; fov?: number };
  shadows?: boolean;
  dpr?: [number, number];
  eager?: boolean;
  label: string;
  frameloop?: 'always' | 'demand';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(eager);
  const mobile = useIsMobile();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '300px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`relative ${className}`} role="img" aria-label={label}>
      {visible ? (
        <Canvas
          shadows={shadows && !mobile}
          dpr={dpr ?? (mobile ? [1, 1.5] : [1, 2])}
          camera={{ position: camera.position, fov: camera.fov ?? 30, near: 0.1, far: 400 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
          frameloop={frameloop}
          style={{ touchAction: 'pan-y' }}
        >
          <Suspense fallback={null}>{children}</Suspense>
        </Canvas>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-stone border-t-walnut" aria-hidden />
        </div>
      )}
    </div>
  );
}
