import { useId } from 'react';

/**
 * Flat vector picture of the device (185 × 125 mm, 160 × 100 mm screen) showing one of the
 * screen designs. Used for cart rows and order summaries, and as the no-WebGL / reduced-motion
 * fallback for the 3D scenes.
 */
export function DeviceFrame({ src = '/screens/world-clock.webp', className = '', title }: { src?: string; className?: string; title?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 185 125" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <linearGradient id={`w${id}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#93664a" />
          <stop offset="0.55" stopColor="#7a523a" />
          <stop offset="1" stopColor="#6a4632" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.18" />
          <stop offset="0.08" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="184" height="124" rx="6" fill={`url(#w${id})`} />
      <rect x="12.5" y="10" width="160" height="100" rx="1" fill="#e9e7e1" />
      <image href={src} x="12.5" y="11" width="160" height="96" preserveAspectRatio="xMidYMid meet" style={{ mixBlendMode: 'multiply' }} />
      <rect x="12.5" y="10" width="160" height="100" rx="1" fill={`url(#s${id})`} />
      <rect x="85" y="114.5" width="15" height="2" rx="1" fill="#3e271a" opacity="0.55" />
    </svg>
  );
}

/** Small thumbnail used in cart rows, order summaries and emails. */
export function DeviceThumb({ className = 'h-14 w-20' }: { className?: string }) {
  return <DeviceFrame className={className} />;
}
