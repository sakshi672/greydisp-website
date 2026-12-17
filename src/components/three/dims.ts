/**
 * Physical dimensions of the Greydisp device, taken from the engineering reference.
 * Scene units: 1 unit = 10 mm.
 *
 * Note: the reference labels the side bezels as 10 mm, but 160 + 10 + 10 ≠ 185.
 * We keep the verified outer size (185 mm) and screen size (160 mm) and centre the
 * screen horizontally (12.5 mm side bezels). Top bezel 10 mm, bottom bezel 15 mm.
 */
export const MM = 0.1;

export const DIM = {
  w: 185 * MM,
  h: 125 * MM,
  d: 15 * MM,
  corner: 6 * MM,
  screenW: 160 * MM,
  screenH: 100 * MM,
  /** Screen centre offset: top bezel 10 mm, bottom bezel 15 mm → +2.5 mm. */
  screenCY: 2.5 * MM,
  /** Front frame depth in front of the display surface (section A-A: 3 mm). */
  frameDepth: 3 * MM,
  displayT: 1.5 * MM,
  plateT: 2 * MM,
  plateInset: 4 * MM,
  stand: { w: 110.5 * MM, h: 75 * MM, t: 2.5 * MM },
  /** Hinge line (top edge of the kickstand) measured from the device centre. */
  hingeY: 17 * MM,
  button: { size: 6 * MM, y: 16 * MM },
  usb: { w: 3.2 * MM, h: 8.5 * MM, y: 0 }, // centre height 62.5 mm from bottom = device centre
  logoY: -(125 / 2 - 7.5) * MM,
  pcb: { w: 50 * MM, h: 60 * MM, t: 1.6 * MM },
  battery: { w: 51 * MM, h: 56 * MM, t: 6 * MM },
} as const;

export const deg = (d: number) => (d * Math.PI) / 180;

/**
 * Pose for the device standing on a surface on its kickstand.
 * tilt = lean back from vertical (20° → ~70° viewing angle).
 * Solves the kickstand opening so its foot touches the surface.
 * Returns the device centre height above the surface, x-rotation and kickstand angle.
 */
export function standingPose(tiltDeg = 20) {
  const t = deg(tiltDeg);
  const halfH = DIM.h / 2, halfD = DIM.d / 2;
  const L = DIM.stand.h;
  const hz = -halfD - 0.02; // hinge sits on the back face
  const centreY = halfH * Math.cos(t) + halfD * Math.sin(t);
  // world y of stand tip = centreY + (hingeY - L cosφ) cos t + (hz - L sinφ) sin t = 0
  const A = L * Math.cos(t), B = L * Math.sin(t);
  const C = centreY + DIM.hingeY * Math.cos(t) + hz * Math.sin(t);
  const R = Math.hypot(A, B);
  const alpha = Math.atan2(B, A);
  const ratio = Math.min(1, C / R);
  const phi = Math.acos(ratio) + alpha;
  return { y: centreY, rotX: -t, standAngle: phi };
}
