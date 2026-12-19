'use client';
import { forwardRef, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { DIM, MM } from './dims';
import { getWoodTextures, makeLogoTexture } from './textures';
import { EinkScreen, type ScreenSpec } from './eink';

/* ------------------------------- geometry helpers ------------------------------- */

function roundedRectShape(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function roundedRectPath(w: number, h: number, r: number, cx = 0, cy = 0) {
  const p = new THREE.Path();
  const s = roundedRectShape(w, h, r, cx, cy);
  p.curves = s.curves;
  return p;
}

/** Extrude centred on z = 0 (depth along +z). */
function extrude(shape: THREE.Shape, depth: number, bevel: number, segs = 3) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.0001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: segs,
    curveSegments: 18,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  g.computeVertexNormals();
  return g;
}

/* --------------------------------- materials --------------------------------- */

function useMaterials() {
  return useMemo(() => {
    const { map, bump } = getWoodTextures();
    const woodMap = map.clone();
    woodMap.repeat.set(1 / DIM.w, 1 / DIM.h);
    woodMap.offset.set(0.5, 0.5);
    woodMap.needsUpdate = true;
    const woodBump = bump.clone();
    woodBump.repeat.copy(woodMap.repeat);
    woodBump.offset.copy(woodMap.offset);
    woodBump.needsUpdate = true;
    const wood = new THREE.MeshPhysicalMaterial({
      map: woodMap, bumpMap: woodBump, bumpScale: 0.6,
      roughness: 0.58, clearcoat: 0.18, clearcoatRoughness: 0.55, sheen: 0.2, sheenRoughness: 0.8, sheenColor: new THREE.Color('#c28a63'),
    });
    const aluminium = new THREE.MeshPhysicalMaterial({ color: '#232323', metalness: 0.65, roughness: 0.48, clearcoat: 0.05 });
    const standAlu = new THREE.MeshPhysicalMaterial({ color: '#262626', metalness: 0.7, roughness: 0.42 });
    const gap = new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.9 });
    const steel = new THREE.MeshStandardMaterial({ color: '#4a4a4a', metalness: 0.9, roughness: 0.32 });
    const hingeMat = new THREE.MeshStandardMaterial({ color: '#1e1e1e', metalness: 0.85, roughness: 0.3 });
    const button = new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.4, roughness: 0.55 });
    const portBlack = new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 });
    const portMetal = new THREE.MeshStandardMaterial({ color: '#9a9a9a', metalness: 0.9, roughness: 0.25 });
    const displayEdge = new THREE.MeshStandardMaterial({ color: '#d4d1ca', roughness: 0.9 });
    const logo = new THREE.MeshStandardMaterial({ color: '#4b2f1f', alphaMap: makeLogoTexture(), transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const pcb = new THREE.MeshStandardMaterial({ color: '#2f5a3c', roughness: 0.6 });
    const chip = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.5 });
    const gold = new THREE.MeshStandardMaterial({ color: '#c9a450', metalness: 0.9, roughness: 0.35 });
    const battery = new THREE.MeshPhysicalMaterial({ color: '#cfcbc2', metalness: 0.75, roughness: 0.35 });
    const batteryLabel = new THREE.MeshStandardMaterial({ color: '#e0c15a', roughness: 0.7 });
    const highlight = new THREE.Color('#b8875f');
    return { wood, aluminium, standAlu, gap, steel, hingeMat, button, portBlack, portMetal, displayEdge, logo, pcb, chip, gold, battery, batteryLabel, highlight };
  }, []);
}

function useGeometries() {
  return useMemo(() => {
    const bevel = 1.2 * MM;
    // Wooden body: outer rounded rectangle with the screen window cut through.
    const outer = roundedRectShape(DIM.w - bevel * 2, DIM.h - bevel * 2, DIM.corner - bevel);
    const hole = roundedRectPath(DIM.screenW + bevel * 2, DIM.screenH + bevel * 2, 1.2 * MM, 0, DIM.screenCY);
    outer.holes.push(hole);
    const body = extrude(outer, DIM.d, bevel, 4);

    const plateW = DIM.w - DIM.plateInset * 2, plateH = DIM.h - DIM.plateInset * 2;
    const plate = extrude(roundedRectShape(plateW, plateH, 3 * MM), DIM.plateT, 0.35 * MM, 2);
    const recess = new THREE.ShapeGeometry(roundedRectShape(DIM.stand.w + 2 * MM, DIM.stand.h + 2 * MM, 3 * MM, 0, 0), 12);
    const stand = extrude(roundedRectShape(DIM.stand.w, DIM.stand.h, 3 * MM), DIM.stand.t, 0.4 * MM, 2);
    const notch = new THREE.ShapeGeometry(roundedRectShape(14 * MM, 3 * MM, 1.5 * MM), 8);
    const usb = extrude(roundedRectShape(DIM.usb.w, DIM.usb.h, DIM.usb.w / 2 - 0.01), 0.6 * MM, 0, 1);
    const usbTongue = new THREE.BoxGeometry(0.7 * MM, 6.2 * MM, 0.3 * MM);
    const display = new THREE.BoxGeometry(DIM.screenW + 1 * MM, DIM.screenH + 1 * MM, DIM.displayT);
    return { body, plate, plateW, plateH, recess, stand, notch, usb, usbTongue, display };
  }, []);
}

/* ---------------------------------- screen ---------------------------------- */

export function useEink(spec: ScreenSpec) {
  const screen = useMemo(() => (typeof document !== 'undefined' ? new EinkScreen(spec) : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const key = JSON.stringify(spec);
  useEffect(() => {
    screen?.setSpec(spec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, key]);
  useEffect(() => () => screen?.dispose(), [screen]);
  useFrame(() => {
    screen?.tick();
  });
  return screen;
}

/* ---------------------------------- model ---------------------------------- */

export type PartName = 'body' | 'display' | 'pcb' | 'battery' | 'plate';

export interface DeviceModelProps {
  screen: EinkScreen | null;
  /** Kickstand opening angle in radians (0 = closed). */
  standAngle?: number;
  /** Per-frame alternative to `standAngle` (e.g. scroll-driven), read without re-rendering. */
  standAngleRef?: { current: number };
  /** Ease the kickstand towards its target (friction-hinge feel). Off when driven by scroll. */
  standDamping?: boolean;
  /** 0 → assembled, 1 → fully exploded along the depth axis. */
  explode?: number;
  /** Per-frame alternative to `explode` (e.g. a looping animation), read without re-rendering. */
  explodeRef?: { current: number };
  highlight?: PartName | null;
  castShadow?: boolean;
}

/** Depth position of each layer for an explode amount (0 assembled → 1 fully apart). */
function layerZ(e: number) {
  return {
    e,
    display: DIM.d / 2 - DIM.frameDepth - DIM.displayT / 2 - e * 2.6,
    pcb: -0.15 - e * 5.2,
    battery: -0.25 - e * 7.6,
    plate: -DIM.d / 2 - DIM.plateT / 2 + 0.12 * MM - e * 10.4,
  };
}

/**
 * Greydisp device built from separate meshes: wooden frame, E-Ink panel, rear plate,
 * kickstand + hinge, power button, USB-C port, screws, and (exploded view) PCB + battery.
 */
export const DeviceModel = forwardRef<THREE.Group, DeviceModelProps>(function DeviceModel(
  { screen, standAngle = 0, standAngleRef, standDamping = true, explode = 0, explodeRef, highlight = null, castShadow = true },
  ref,
) {
  const m = useMaterials();
  const g = useGeometries();
  const standRef = useRef<THREE.Group>(null);
  const currentAngle = useRef(standAngle);
  const displayRef = useRef<THREE.Group>(null);
  const pcbRef = useRef<THREE.Group>(null);
  const batteryRef = useRef<THREE.Group>(null);
  const plateRef = useRef<THREE.Group>(null);
  const screenMat = useMemo(
    // polygon offset: the screen always draws over the panel behind it (no depth flicker on phone GPUs)
    () => new THREE.MeshStandardMaterial({ map: screen?.texture ?? null, roughness: 0.94, metalness: 0, color: '#ffffff', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),
    [screen],
  );

  useFrame((_, dt) => {
    // ease the kickstand (friction hinge feel)
    const target = standAngleRef ? standAngleRef.current : standAngle;
    currentAngle.current = standDamping ? THREE.MathUtils.damp(currentAngle.current, target, 6, dt) : target;
    if (standRef.current) standRef.current.rotation.x = currentAngle.current;
    // layers move apart along the depth axis
    const e = explodeRef ? explodeRef.current : explode;
    const z = layerZ(e);
    if (displayRef.current) displayRef.current.position.z = z.display;
    if (pcbRef.current) { pcbRef.current.position.z = z.pcb; pcbRef.current.visible = e > 0.01; }
    if (batteryRef.current) { batteryRef.current.position.z = z.battery; batteryRef.current.visible = e > 0.01; }
    if (plateRef.current) plateRef.current.position.z = z.plate;
  });

  const emissiveFor = (p: PartName) => (highlight === p ? 0.18 : 0);
  useEffect(() => {
    const setE = (mat: THREE.MeshStandardMaterial, p: PartName) => {
      mat.emissive = m.highlight;
      mat.emissiveIntensity = emissiveFor(p);
    };
    setE(m.wood, 'body'); setE(m.displayEdge, 'display'); setE(m.pcb, 'pcb'); setE(m.battery, 'battery'); setE(m.aluminium, 'plate');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight, m]);

  const z0 = layerZ(explodeRef ? explodeRef.current : explode);
  const screwPos: [number, number][] = [
    [-(g.plateW / 2 - 7 * MM), g.plateH / 2 - 7 * MM],
    [g.plateW / 2 - 7 * MM, g.plateH / 2 - 7 * MM],
    [-(g.plateW / 2 - 7 * MM), -(g.plateH / 2 - 7 * MM)],
    [g.plateW / 2 - 7 * MM, -(g.plateH / 2 - 7 * MM)],
  ];
  const sx = -DIM.w / 2;

  return (
    <group ref={ref}>
      {/* 1. Wooden front frame / body */}
      <mesh geometry={g.body} material={m.wood} castShadow={castShadow} receiveShadow name="wooden-frame" />
      {/* brand mark engraved on the lower bezel */}
      <mesh position={[0, DIM.logoY, DIM.d / 2 + 0.002]} material={m.logo}>
        <planeGeometry args={[30 * MM, 30 * MM * (160 / 1024)]} />
      </mesh>

      {/* 2. E-Ink display panel (paper-like matte front, recessed 3 mm behind the frame) */}
      <group ref={displayRef} position={[0, DIM.screenCY, z0.display]}>
        <mesh geometry={g.display} material={m.displayEdge} castShadow={castShadow} />
        <mesh position={[0, 0, DIM.displayT / 2 + 0.006]} material={screenMat} name="eink-screen">
          <planeGeometry args={[DIM.screenW, DIM.screenH]} />
        </mesh>
      </group>

      {/* Internal components — only visible while exploded */}
      {(
        <>
          <group ref={pcbRef} position={[-2.6, -0.2, z0.pcb]} visible={z0.e > 0.01}>
            <mesh material={m.pcb} castShadow>
              <boxGeometry args={[DIM.pcb.w, DIM.pcb.h, DIM.pcb.t]} />
            </mesh>
            {[[-1, 1.2, 1.4, 1.4], [1, 1.4, 1.0, 0.6], [0.8, -0.8, 1.2, 1.2], [-1.2, -1.4, 0.8, 0.5], [-0.9, -0.2, 0.6, 0.6]].map(([x, y, w, h], i) => (
              <mesh key={i} position={[x, y, DIM.pcb.t / 2 + 0.06]} material={m.chip}>
                <boxGeometry args={[w, h, 0.12]} />
              </mesh>
            ))}
            {Array.from({ length: 10 }, (_, i) => (
              <mesh key={`p${i}`} position={[-2.2 + i * 0.48, -2.7, DIM.pcb.t / 2 + 0.01]} material={m.gold}>
                <boxGeometry args={[0.2, 0.3, 0.02]} />
              </mesh>
            ))}
          </group>
          <group ref={batteryRef} position={[2.65, -0.2, z0.battery]} visible={z0.e > 0.01}>
            <mesh material={m.battery} castShadow>
              <boxGeometry args={[DIM.battery.w, DIM.battery.h, DIM.battery.t]} />
            </mesh>
            <mesh position={[0, 0, DIM.battery.t / 2 + 0.005]} material={m.batteryLabel}>
              <planeGeometry args={[DIM.battery.w * 0.8, DIM.battery.h * 0.35]} />
            </mesh>
          </group>
        </>
      )}

      {/* 3. Rear casing: matte black aluminium back plate */}
      <group ref={plateRef} position={[0, 0, z0.plate]}>
        <mesh geometry={g.plate} material={m.aluminium} castShadow={castShadow} receiveShadow name="back-plate" />
        {/* kickstand recess (3 mm) shown as the shadow gap around the stand */}
        <mesh position={[0, DIM.hingeY - DIM.stand.h / 2, -DIM.plateT / 2 - 0.004]} rotation={[0, Math.PI, 0]} geometry={g.recess} material={m.gap} />
        {/* finger notch below the stand */}
        <mesh position={[0, DIM.hingeY - DIM.stand.h - 1.6 * MM, -DIM.plateT / 2 - 0.005]} rotation={[0, Math.PI, 0]} geometry={g.notch} material={m.gap} />
        {/* 8. Four rear corner screws */}
        {screwPos.map(([x, y], i) => (
          <group key={i} position={[x, y, -DIM.plateT / 2 - 0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={m.steel}>
              <cylinderGeometry args={[1.9 * MM, 2.1 * MM, 0.5 * MM, 24]} />
            </mesh>
            <mesh position={[0, -0.03, 0]} material={m.gap}>
              <boxGeometry args={[2.4 * MM, 0.2 * MM, 0.5 * MM]} />
            </mesh>
            <mesh position={[0, -0.03, 0]} material={m.gap}>
              <boxGeometry args={[0.5 * MM, 0.2 * MM, 2.4 * MM]} />
            </mesh>
          </group>
        ))}

        {/* 4 + 5. Aluminium kickstand on a low-profile friction hinge */}
        <group position={[0, DIM.hingeY, -DIM.plateT / 2 - DIM.stand.t / 2 - 0.01]}>
          <group ref={standRef}>
            <mesh position={[0, -DIM.stand.h / 2, 0]} geometry={g.stand} material={m.standAlu} castShadow={castShadow} name="kickstand" />
          </group>
          {/* hinge barrel with knuckles */}
          {[-4.6, -2.3, 0, 2.3, 4.6].map((x, i) => (
            <mesh key={i} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.hingeMat} castShadow={castShadow}>
              <cylinderGeometry args={[1.6 * MM, 1.6 * MM, 21 * MM, 20]} />
            </mesh>
          ))}
          {[-5.65, 5.65].map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.steel}>
              <cylinderGeometry args={[1.1 * MM, 1.1 * MM, 1 * MM, 16]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 6. Power button (6 × 6 mm) on the left side */}
      <group position={[sx, DIM.button.y, 0]}>
        <mesh position={[-0.02, 0, 0]} material={m.button} castShadow={castShadow}>
          <boxGeometry args={[0.9 * MM, DIM.button.size, DIM.button.size]} />
        </mesh>
        <mesh position={[-0.002, 0, 0]} rotation={[0, -Math.PI / 2, 0]} material={m.gap}>
          <planeGeometry args={[DIM.button.size + 1 * MM, DIM.button.size + 1 * MM]} />
        </mesh>
      </group>

      {/* 7. USB-C port (8.5 × 3.2 mm) on the left side, centred at 62.5 mm */}
      <group position={[sx - 0.004, DIM.usb.y, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh geometry={g.usb} material={m.portMetal} scale={[1.18, 1.07, 1]} position={[0, 0, -0.02]} />
        <mesh geometry={g.usb} material={m.portBlack} position={[0, 0, -0.015]} />
        <mesh geometry={g.usbTongue} material={m.portMetal} position={[0, 0, 0.0]} rotation={[0, 0, 0]} />
      </group>
    </group>
  );
});
