import { DeviceFrame } from '../ui/DeviceThumb';
import { FEATURE_LIST, type FeatureMode } from '../three/features';
import manifest from '../three/screens.json';

const SCREENS = manifest as Record<FeatureMode, string[]>;

/** One design per feature, as it appears on the display. */
export function ScreenGallery() {
  const items = FEATURE_LIST.flatMap((f) => (SCREENS[f.mode]?.[0] ? [{ f, src: SCREENS[f.mode][0] }] : []));
  return (
    <section id="screens" className="scroll-mt-24 bg-ivory py-20 lg:py-28" aria-labelledby="screens-title">
      <div className="container-gd">
        <div className="max-w-2xl">
          <p className="eyebrow">On the display</p>
          <h2 id="screens-title" className="h-section mt-4">One display. Many ways to see your world.</h2>
          <p className="lead mt-4">Eight ways to use it, each shown as it appears on the monochrome E-Ink screen. Scores, weather and market figures are sample data.</p>
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-8 lg:grid-cols-4">
          {items.map(({ f, src }) => (
            <li key={f.mode}>
              <DeviceFrame src={src} className="w-full drop-shadow-[0_14px_20px_rgb(0_0_0/0.12)]" title={`The display showing ${f.label}`} />
              <p className="mt-4 text-sm font-medium">{f.label}</p>
              <p className="mt-1 text-[13px] leading-snug text-charcoal/55">{f.headline}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
