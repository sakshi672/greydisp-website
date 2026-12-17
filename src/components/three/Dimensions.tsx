'use client';
import { Html, Line } from '@react-three/drei';
import { usePalette } from '../layout/usePalette';

/** A fine dimension line with end ticks and a floating mm label. */
export function DimensionLine({
  from, to, label, tick = [0, 0.35, 0], visible = true,
}: {
  from: [number, number, number];
  to: [number, number, number];
  label: string;
  tick?: [number, number, number];
  visible?: boolean;
}) {
  // Stay mounted and toggle visibility (unmounting drei <Html> mid-render warns in React 19).
  const mid: [number, number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  const t1: [number, number, number][] = [
    [from[0] - tick[0], from[1] - tick[1], from[2] - tick[2]],
    [from[0] + tick[0], from[1] + tick[1], from[2] + tick[2]],
  ];
  const t2: [number, number, number][] = [
    [to[0] - tick[0], to[1] - tick[1], to[2] - tick[2]],
    [to[0] + tick[0], to[1] + tick[1], to[2] + tick[2]],
  ];
  const color = usePalette().tokens.walnut;
  return (
    <group visible={visible}>
      <Line points={[from, to]} color={color} lineWidth={1.2} />
      <Line points={t1} color={color} lineWidth={1.2} />
      <Line points={t2} color={color} lineWidth={1.2} />
      <Html position={mid} center zIndexRange={[20, 0]} style={{ display: visible ? 'block' : 'none' }}>
        <span className="whitespace-nowrap rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-medium tracking-wide text-charcoal shadow-soft ring-1 ring-stone">
          {label}
        </span>
      </Html>
    </group>
  );
}
