'use client';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { DeviceModel, useEink } from './DeviceModel';
import { standingPose } from './dims';
import { getWoodTextures } from './textures';
import type { ScreenSpec } from './eink';

/** Scenes are in centimetres (1 unit = 10 mm, same as the device). Tabletops sit at y = 0. */
export type Environment3D = 'workspace' | 'living' | 'personal';

function useWood(tint: string, repeat = 0.02, roughness = 0.62) {
  return useMemo(() => {
    const { map, bump } = getWoodTextures();
    const m = map.clone();
    m.repeat.set(repeat, repeat * 2);
    m.needsUpdate = true;
    const b = bump.clone();
    b.repeat.copy(m.repeat);
    b.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({ map: m, bumpMap: b, bumpScale: 0.3, color: tint, roughness, clearcoat: 0.12, clearcoatRoughness: 0.6 });
  }, [tint, repeat, roughness]);
}

function StandingDevice({ spec, position = [0, 0, 0], rotationY = 0 }: { spec: ScreenSpec; position?: [number, number, number]; rotationY?: number }) {
  const screen = useEink(spec);
  const pose = useMemo(() => standingPose(20), []);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group position={[0, pose.y, 0]} rotation={[pose.rotX, 0, 0]}>
        <DeviceModel screen={screen} standAngle={pose.standAngle} />
      </group>
    </group>
  );
}

/** A very slow handheld-style drift, always looking at the display. */
function CameraDrift({ base, target, amp = 2, speed = 0.1, reduced }: { base: [number, number, number]; target: [number, number, number]; amp?: number; speed?: number; reduced: boolean }) {
  const t = useRef(new THREE.Vector3(...target));
  useFrame(({ camera, clock }) => {
    const k = reduced ? 0 : clock.elapsedTime * speed;
    camera.position.set(base[0] + Math.sin(k) * amp * 2, base[1] + Math.sin(k * 0.7) * amp * 0.3, base[2] + Math.cos(k) * amp * 0.5);
    camera.lookAt(t.current);
  });
  return null;
}

interface RoomProps {
  wall: string;
  floor?: THREE.Material;
  light: string;
  sun: [number, number, number];
  sunIntensity: number;
  ambient?: number;
  /** Window on the back wall: centre x, colour of the sky, brightness. */
  window?: { x: number; sky: string; glow: number };
  fogFar?: number;
}

/** Back wall with skirting, floor, a window, daylight and soft reflections. */
function Room({ wall, floor, light, sun, sunIntensity, ambient = 0.32, window: win, fogFar = 260 }: RoomProps) {
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: wall, roughness: 0.96 }), [wall]);
  return (
    <>
      <color attach="background" args={[wall]} />
      <fog attach="fog" args={[wall, 90, fogFar]} />
      <ambientLight intensity={ambient} color={light} />
      <hemisphereLight args={[light, '#8a7a68', 0.25]} />
      <directionalLight position={sun} intensity={sunIntensity} color={light} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02}
        shadow-camera-left={-80} shadow-camera-right={80} shadow-camera-top={80} shadow-camera-bottom={-80} shadow-camera-far={260} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} color={light} position={[sun[0] * 0.4, 20, 30]} scale={[40, 24, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#ffffff" position={[-30, 10, 0]} rotation-y={Math.PI / 2} scale={[30, 20, 1]} />
        <Lightformer form="rect" intensity={0.4} color={wall} position={[0, -20, 0]} rotation-x={-Math.PI / 2} scale={[60, 60, 1]} />
      </Environment>
      {/* back wall + skirting */}
      <mesh position={[0, 20, -42]} receiveShadow material={wallMat}>
        <planeGeometry args={[420, 220]} />
      </mesh>
      <mesh position={[0, -71, -41.4]} receiveShadow>
        <boxGeometry args={[420, 10, 1.2]} />
        <meshStandardMaterial color={wall} roughness={0.7} />
      </mesh>
      {/* floor */}
      <mesh position={[0, -76, 60]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floor}>
        <planeGeometry args={[420, 220]} />
        {!floor && <meshStandardMaterial color="#d9cdbb" roughness={0.9} />}
      </mesh>
      {win && (
        <group position={[win.x, 26, -41.6]}>
          <mesh>
            <planeGeometry args={[46, 70]} />
            <meshBasicMaterial color={win.sky} toneMapped={false} />
          </mesh>
          {/* frame and glazing bars */}
          {[[0, 35.5, 50, 2.4], [0, -35.5, 50, 2.4], [0, 0, 46, 1.4]].map(([x, y, w, h], i) => (
            <mesh key={`h${i}`} position={[x, y, 0.6]}><boxGeometry args={[w, h, 1.4]} /><meshStandardMaterial color="#f3efe8" roughness={0.6} /></mesh>
          ))}
          {[[-24, 73], [24, 73], [0, 70]].map(([x, h], i) => (
            <mesh key={`v${i}`} position={[x, 0, 0.6]}><boxGeometry args={[i === 2 ? 1.4 : 2.4, h, 1.4]} /><meshStandardMaterial color="#f3efe8" roughness={0.6} /></mesh>
          ))}
          <pointLight position={[0, 0, 24]} intensity={win.glow * 160} distance={190} decay={2} color={win.sky} />
        </group>
      )}
    </>
  );
}

/** Tall, slightly curved leaves (a snake plant) in a matte ceramic pot. */
function SnakePlant({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f5a3a', roughness: 0.55, side: THREE.DoubleSide }), []);
  const blades = useMemo(
    () => Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.4;
      return { a, h: 22 + ((i * 37) % 11), lean: 0.08 + ((i * 13) % 7) / 60 };
    }),
    [],
  );
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[5.4, 4.4, 10, 40]} />
        <meshStandardMaterial color="#e9e4da" roughness={0.85} />
      </mesh>
      <mesh position={[0, 9.7, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[5, 32]} />
        <meshStandardMaterial color="#3a2b20" roughness={1} />
      </mesh>
      {blades.map((b, i) => (
        <mesh key={i} position={[Math.cos(b.a) * 1.6, 9.5 + b.h / 2, Math.sin(b.a) * 1.6]} rotation={[Math.sin(b.a) * b.lean, b.a, -Math.cos(b.a) * b.lean]} material={leaf} castShadow>
          <cylinderGeometry args={[0.05, 1.5, b.h, 3, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}

/** Floor-standing plant with broad leaves. */
function FloorPlant({ position }: { position: [number, number, number] }) {
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: '#46613d', roughness: 0.5 }), []);
  const leaves = useMemo(
    () => Array.from({ length: 22 }, (_, i) => {
      const a = i * 2.4;
      const y = 20 + (i / 22) * 60;
      const r = 8 + Math.sin(i * 1.7) * 3;
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r] as [number, number, number], a, s: 1 - i / 60 };
    }),
    [],
  );
  return (
    <group position={position}>
      <mesh position={[0, 12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[11, 9, 24, 40]} />
        <meshStandardMaterial color="#cfc6b8" roughness={0.9} />
      </mesh>
      <mesh position={[0, 50, 0]} castShadow>
        <cylinderGeometry args={[0.6, 0.9, 56, 8]} />
        <meshStandardMaterial color="#5b4636" roughness={0.8} />
      </mesh>
      {leaves.map((l, i) => (
        <mesh key={i} position={l.p} rotation={[0.5, -l.a, 0.3]} scale={[5.5 * l.s, 0.5, 8 * l.s]} material={leaf} castShadow>
          <sphereGeometry args={[1, 16, 10]} />
        </mesh>
      ))}
    </group>
  );
}

function Books({ position, rotationY = 0, colors }: { position: [number, number, number]; rotationY?: number; colors: [string, number][] }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {colors.map(([c, h], i) => {
        const y = colors.slice(0, i).reduce((s, [, hh]) => s + hh, 0) + h / 2;
        return (
          <RoundedBox key={i} args={[15 - i * 0.6, h, 21 - i * 0.8]} radius={0.15} position={[i * 0.5, y, (i % 2) * 0.4]} castShadow receiveShadow>
            <meshStandardMaterial color={c} roughness={0.85} />
          </RoundedBox>
        );
      })}
    </group>
  );
}

/* --------------------------------- Workspace --------------------------------- */
/* A home-office desk on a bright morning: laptop, coffee, notebook, a plant. World Clock. */

function Workspace({ reduced }: { reduced: boolean }) {
  const desk = useWood('#f3e2cc', 0.012, 0.55);
  const floor = useWood('#b89574', 0.006, 0.7);
  const alu = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#c7c8cb', metalness: 0.85, roughness: 0.32 }), []);
  const ceramic = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.3, clearcoat: 0.7 }), []);
  return (
    <>
      <Room wall="#ece9e3" floor={floor} light="#fbf7f0" sun={[-50, 45, 30]} sunIntensity={2.4} window={{ x: -58, sky: '#f4f7fb', glow: 3 }} />
      <CameraDrift base={[8, 13, 54]} target={[1, 6, 0]} reduced={reduced} />
      {/* desk with legs */}
      <mesh position={[0, -1.6, -2]} material={desk} receiveShadow castShadow>
        <boxGeometry args={[150, 3.2, 72]} />
      </mesh>
      {[[-70, -32], [70, -32], [-70, 28], [70, 28]].map(([x, z], i) => (
        <mesh key={i} position={[x, -39, z]} castShadow>
          <boxGeometry args={[3, 72, 3]} />
          <meshStandardMaterial color="#2a2a2a" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      <StandingDevice spec={{ mode: 'worldclock' }} position={[-6, 0, 4]} rotationY={0.14} />
      {/* laptop, open */}
      <group position={[25, 0, -2]} rotation={[0, -0.42, 0]}>
        <RoundedBox args={[31, 1.2, 21]} radius={0.5} position={[0, 0.6, 0]} material={alu} castShadow receiveShadow />
        <mesh position={[0, 1.22, 1.8]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[26, 9.5]} />
          <meshStandardMaterial color="#3a3a3c" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.22, 7.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[11, 6.5]} />
          <meshStandardMaterial color="#b9babd" roughness={0.4} metalness={0.6} />
        </mesh>
        <group position={[0, 1.2, -10.3]} rotation={[-0.3, 0, 0]}>
          <RoundedBox args={[31, 20, 0.7]} radius={0.3} position={[0, 10, 0]} material={alu} castShadow />
          <mesh position={[0, 10.3, 0.37]}>
            <planeGeometry args={[28.5, 17.5]} />
            <meshStandardMaterial color="#e8eaee" emissive="#e8eaee" emissiveIntensity={0.25} roughness={0.25} />
          </mesh>
          {[[-6, 14, 12], [-6, 11.5, 16], [-6, 9, 9], [6.5, 12.5, 8]].map(([x, y, w], i) => (
            <mesh key={i} position={[x + (w - 12) / 2, y, 0.38]}>
              <planeGeometry args={[w, 0.9]} />
              <meshBasicMaterial color="#b9bec7" />
            </mesh>
          ))}
        </group>
      </group>
      {/* notebook and pen */}
      <group position={[-34, 0, 14]} rotation={[0, 0.3, 0]}>
        <RoundedBox args={[15, 1.4, 21]} radius={0.25} position={[0, 0.7, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#3b3833" roughness={0.85} />
        </RoundedBox>
        <mesh position={[3.5, 1.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.5, 21]} />
          <meshStandardMaterial color="#9a7a5e" />
        </mesh>
        <mesh position={[10, 0.45, 3]} rotation={[0, 0.25, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 14, 12]} />
          <meshStandardMaterial color="#1f1f1f" roughness={0.35} metalness={0.3} />
        </mesh>
      </group>
      {/* coffee */}
      <group position={[-21, 0, -12]}>
        <mesh position={[0, 0.4, 0]} material={ceramic} castShadow receiveShadow><cylinderGeometry args={[6.6, 6, 0.8, 48]} /></mesh>
        <mesh position={[0, 4.6, 0]} material={ceramic} castShadow><cylinderGeometry args={[4, 3.3, 8, 48]} /></mesh>
        <mesh position={[0, 8.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3.7, 48]} />
          <meshStandardMaterial color="#3b2416" roughness={0.25} />
        </mesh>
        <mesh position={[4.4, 4.8, 0]} material={ceramic} castShadow><torusGeometry args={[1.8, 0.45, 12, 24, Math.PI * 1.3]} /></mesh>
      </group>
      <SnakePlant position={[-46, 0, -22]} scale={1.05} />
      {/* wall shelf with books */}
      <mesh position={[18, 30, -36]} castShadow receiveShadow material={desk}>
        <boxGeometry args={[60, 2, 12]} />
      </mesh>
      <group position={[4, 31, -36]}>
        {[['#2f3a44', 16], ['#c9b89f', 14], ['#7a5a43', 17], ['#e3ddd2', 13], ['#454545', 15]].map(([c, h], i) => (
          <mesh key={i} position={[i * 2.6, (h as number) / 2, 0]} castShadow>
            <boxGeometry args={[2.3, h as number, 10]} />
            <meshStandardMaterial color={c as string} roughness={0.85} />
          </mesh>
        ))}
      </group>
      <ContactShadows position={[0, 0.02, 0]} opacity={0.38} scale={130} blur={2.4} far={24} resolution={1024} color="#3a2a1e" />
    </>
  );
}

/* -------------------------------- Living space -------------------------------- */
/* A walnut sideboard in warm late-afternoon light: a print, a vase, books, a plant. Photo. */

function Living({ reduced }: { reduced: boolean }) {
  const walnut = useWood('#8a5e40', 0.014, 0.5);
  const floor = useWood('#c8a27e', 0.006, 0.75);
  const clay = useMemo(() => new THREE.MeshStandardMaterial({ color: '#cbbcaa', roughness: 0.92 }), []);
  return (
    <>
      <Room wall="#ebe2d5" floor={floor} light="#ffe2bd" sun={[60, 28, 26]} sunIntensity={2.9} ambient={0.3} window={{ x: 74, sky: '#fff1dc', glow: 2.5 }} />
      <CameraDrift base={[-6, 11, 52]} target={[2, 5, 0]} reduced={reduced} amp={1.8} />
      {/* sideboard against the wall */}
      <RoundedBox args={[120, 3, 42]} radius={0.5} position={[0, -1.5, -20]} material={walnut} castShadow receiveShadow />
      <RoundedBox args={[118, 52, 40]} radius={0.4} position={[0, -29, -20]} material={walnut} castShadow receiveShadow />
      {[-30, 0, 30].map((x) => (
        <mesh key={x} position={[x, -28, 0.2]}>
          <boxGeometry args={[0.3, 46, 0.3]} />
          <meshStandardMaterial color="#3a271b" />
        </mesh>
      ))}
      <StandingDevice spec={{ mode: 'photos', index: 0 }} position={[-4, 0, -6]} rotationY={0.16} />
      {/* framed print on the wall */}
      <group position={[22, 34, -41.2]}>
        <mesh castShadow><boxGeometry args={[30, 40, 1.4]} /><meshStandardMaterial color="#2a2420" roughness={0.6} /></mesh>
        <mesh position={[0, 0, 0.75]}><planeGeometry args={[27, 37]} /><meshStandardMaterial color="#f2ede3" roughness={0.95} /></mesh>
        <mesh position={[0, 2, 0.8]}><circleGeometry args={[7, 48]} /><meshStandardMaterial color="#c58f63" roughness={0.95} /></mesh>
        <mesh position={[0, -8, 0.8]}><planeGeometry args={[20, 0.6]} /><meshStandardMaterial color="#3a3029" /></mesh>
      </group>
      {/* vase with dried stems */}
      <group position={[21, 0, -24]}>
        <mesh position={[0, 7, 0]} material={clay} castShadow>
          <latheGeometry args={[[[0, 0], [3.6, 0], [4.8, 3], [5, 7], [3.2, 12], [2.2, 14], [2.6, 15]].map(([x, y]) => new THREE.Vector2(x, y - 7)), 48]} />
        </mesh>
        {[[-0.32, 0.2], [0.26, -0.15], [0.05, 0.34], [-0.1, -0.3]].map(([rz, rx], i) => (
          <mesh key={i} position={[0, 24, 0]} rotation={[rx, 0, rz]} castShadow>
            <cylinderGeometry args={[0.12, 0.22, 28, 5]} />
            <meshStandardMaterial color="#6b5440" />
          </mesh>
        ))}
      </group>
      <Books position={[-26, 0, -22]} rotationY={0.45} colors={[['#2f2f2f', 1.8], ['#d3c4ad', 1.3], ['#7a5a43', 1.5]]} />
      {/* small ceramic bowl */}
      <mesh position={[-16, 1.6, -4]} castShadow receiveShadow>
        <sphereGeometry args={[4, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#efe9df" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <FloorPlant position={[-78, -76, -22]} />
      {/* rug */}
      <mesh position={[0, -75.8, 40]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[160, 90]} />
        <meshStandardMaterial color="#e3d8c7" roughness={1} />
      </mesh>
      <ContactShadows position={[0, 0.02, -20]} opacity={0.42} scale={120} blur={2.4} far={22} resolution={1024} color="#3a2a1e" />
    </>
  );
}

/* ------------------------------- Personal space ------------------------------- */
/* A bedside table at night, lit by a reading lamp, the bed beside it. Flip Clock. */

function Personal({ reduced }: { reduced: boolean }) {
  const oak = useWood('#9a6e4e', 0.018, 0.55);
  const floor = useWood('#8f6f55', 0.006, 0.8);
  const linen = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efeae2', roughness: 1 }), []);
  const throwMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b7a58f', roughness: 1 }), []);
  const lampRef = useRef<THREE.PointLight>(null);
  return (
    <>
      <Room wall="#d9d1c6" floor={floor} light="#c8d2e4" sun={[-40, 40, 30]} sunIntensity={0.45} ambient={0.16} window={{ x: -64, sky: '#4a5a78', glow: 1.2 }} fogFar={220} />
      <CameraDrift base={[2, 12, 52]} target={[4, 6, 0]} reduced={reduced} amp={1.5} />
      {/* nightstand with a drawer */}
      <RoundedBox args={[50, 3, 40]} radius={0.6} position={[0, -1.5, -10]} material={oak} castShadow receiveShadow />
      <RoundedBox args={[48, 40, 38]} radius={0.6} position={[0, -23, -10]} material={oak} castShadow receiveShadow />
      <mesh position={[0, -10, 9.2]}><boxGeometry args={[46, 0.3, 0.3]} /><meshStandardMaterial color="#3a2a1e" /></mesh>
      <mesh position={[0, -6, 9.4]}><boxGeometry args={[9, 0.9, 0.8]} /><meshStandardMaterial color="#2c2c2c" metalness={0.6} roughness={0.4} /></mesh>
      {[[-21, -6], [21, -6], [-21, -26], [21, -26]].map(([x, z], i) => (
        <mesh key={i} position={[x, -52, z]}><cylinderGeometry args={[1, 0.8, 18, 10]} /><meshStandardMaterial color="#6e4f38" /></mesh>
      ))}
      <StandingDevice spec={{ mode: 'flipclock' }} position={[-6, 0, -2]} rotationY={0.18} />
      {/* reading lamp */}
      <group position={[14, 0, -20]}>
        <mesh position={[0, 1, 0]} castShadow><cylinderGeometry args={[4.5, 5, 2, 32]} /><meshStandardMaterial color="#ddd5c8" roughness={0.6} /></mesh>
        <mesh position={[0, 12, 0]} castShadow><cylinderGeometry args={[0.45, 0.45, 22, 12]} /><meshStandardMaterial color="#b49a6a" metalness={0.8} roughness={0.3} /></mesh>
        <mesh position={[0, 26, 0]}>
          <cylinderGeometry args={[6, 9, 11, 48, 1, true]} />
          <meshStandardMaterial color="#f6ecda" emissive="#ffcf8a" emissiveIntensity={0.9} side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
        <pointLight ref={lampRef} position={[0, 23, 2]} intensity={520} distance={110} decay={2} color="#ffc88a" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.001} />
      </group>
      {/* book with reading glasses */}
      <group position={[-28, 0, 4]} rotation={[0, -0.32, 0]}>
        <RoundedBox args={[13, 2.2, 19]} radius={0.2} position={[0, 1.1, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#5a4a3c" roughness={0.9} />
        </RoundedBox>
        {[-2.1, 2.1].map((x) => (
          <mesh key={x} position={[x, 2.4, 2]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.7, 0.16, 8, 32]} />
            <meshStandardMaterial color="#1f1f1f" />
          </mesh>
        ))}
        <mesh position={[0, 2.4, 2]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 0.9, 6]} /><meshStandardMaterial color="#1f1f1f" /></mesh>
      </group>
      {/* the bed beside it: upholstered headboard, mattress, duvet, pillows, a throw */}
      <group position={[96, 0, 0]}>
        <RoundedBox args={[150, 70, 8]} radius={3} position={[0, 10, -38]} castShadow receiveShadow>
          <meshStandardMaterial color="#cbbfae" roughness={1} />
        </RoundedBox>
        <RoundedBox args={[140, 26, 200]} radius={4} position={[0, -14, 64]} material={linen} castShadow receiveShadow />
        <RoundedBox args={[56, 13, 30]} radius={6} position={[-34, 4, -18]} rotation={[-0.25, 0.04, 0]} material={linen} castShadow receiveShadow />
        <RoundedBox args={[142, 4, 70]} radius={2} position={[0, -0.5, 60]} material={throwMat} castShadow receiveShadow />
      </group>
      <ContactShadows position={[0, 0.02, -10]} opacity={0.5} scale={70} blur={2.2} far={20} resolution={1024} color="#2e2118" />
    </>
  );
}

export function LifestyleScene({ env, reduced }: { env: Environment3D; reduced: boolean }) {
  if (env === 'workspace') return <Workspace reduced={reduced} />;
  if (env === 'living') return <Living reduced={reduced} />;
  return <Personal reduced={reduced} />;
}
