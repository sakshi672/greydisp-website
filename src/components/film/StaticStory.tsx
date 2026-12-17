import Link from 'next/link';
import { DeviceFrame } from '../ui/DeviceThumb';
import { Logo } from '../layout/Logo';
import { SCREENS, featureInfo, type FeatureMode } from '../three/eink';

const STORY: { id: string; mode: FeatureMode; index?: number }[] = [
  { id: 'world-clock', mode: 'worldclock' },
  { id: 'flip-clock', mode: 'flipclock' },
  { id: 'scores', mode: 'sports' },
  { id: 'photos', mode: 'photos' },
  { id: 'wallpapers', mode: 'wallpapers' },
  { id: 'message', mode: 'message' },
];

const src = (mode: FeatureMode, i = 0) => SCREENS[mode]?.[i] ?? SCREENS.worldclock[0];

/**
 * The homepage without the 3D film: for visitors who prefer reduced motion, or whose browser
 * cannot run WebGL. Same chapters, same words, the real screen designs; nothing moves.
 */
export function StaticStory() {
  return (
    <div className="bg-paper">
      <section className="container-gd flex min-h-[92svh] flex-col items-center justify-center pb-16 pt-28 text-center">
        <DeviceFrame src={src('worldclock')} className="w-full max-w-xl drop-shadow-[0_30px_40px_rgb(0_0_0/0.18)]" title="The GREYDISP display showing a world clock" />
        <h1 className="sr-only">GREYDISP — Technology, thoughtfully displayed.</h1>
        <p className="eyebrow mt-12 tracking-[0.42em]">Greydisp</p>
        <p className="h-display mt-4 max-w-3xl">Technology, thoughtfully displayed.</p>
        <p className="lead mx-auto mt-4 max-w-xl">One display. Multiple experiences. A more thoughtful way to stay connected.</p>
        <a href="#features" className="btn-primary mt-8">Discover GREYDISP</a>
      </section>

      <section id="features" className="border-t border-stone/70 bg-ivory py-20 text-center lg:py-28">
        <div className="container-gd">
          <p className="eyebrow">One product. Multiple possibilities.</p>
          <h2 className="h-section mx-auto mt-4 max-w-3xl">One beautifully crafted display. Multiple ways to make it yours.</h2>
        </div>
      </section>

      {STORY.map((s, k) => {
        const f = featureInfo(s.mode);
        return (
          <section key={s.id} id={s.id} className={`py-20 lg:py-28 ${k % 2 ? 'bg-ivory' : 'bg-paper'}`}>
            <div className={`container-gd grid items-center gap-10 lg:grid-cols-2 lg:gap-16 ${k % 2 ? 'lg:[&>*:first-child]:order-2' : ''}`}>
              <DeviceFrame src={src(s.mode, s.index)} className="w-full drop-shadow-[0_24px_32px_rgb(0_0_0/0.16)]" title={`The display showing ${f.label}`} />
              <div>
                <p className="eyebrow">
                  <span className="tabular-nums text-charcoal/40">0{k + 1}</span>
                  <span className="mx-2 text-charcoal/25">/</span>
                  {f.label}
                </p>
                <h2 className="h-section mt-4">{f.headline}</h2>
                <p className="lead mt-4">{f.description}</p>
                {f.sampleNote && <p className="mt-4 text-xs text-charcoal/45">{f.sampleNote}</p>}
              </div>
            </div>
          </section>
        );
      })}

      <section id="design" className="border-t border-stone/70 bg-paper py-20 lg:py-28">
        <div className="container-gd max-w-3xl text-center">
          <p className="eyebrow">Design &amp; craftsmanship</p>
          <h2 className="h-section mt-4">Designed to be seen. Crafted to belong.</h2>
          <ul className="mx-auto mt-8 grid max-w-xl gap-3 text-left text-charcoal/75 sm:grid-cols-2">
            {['Natural wooden frame', 'Minimalist E-Ink display', 'Slim 15 mm profile', 'Integrated rear kickstand', 'Power button and USB-C on the side', 'Understated design'].map((t) => (
              <li key={t} className="flex items-center gap-3"><span className="h-px w-5 bg-walnut" />{t}</li>
            ))}
          </ul>
          <Link href="/product#explore" className="btn-ghost mt-10">See it in 3D on the product page</Link>
        </div>
      </section>

      <section id="make-it-yours" className="bg-ivory py-24 text-center lg:py-32">
        <div className="container-gd">
          <Logo className="justify-center" size="lg" />
          <h2 className="h-display mt-6">Make it yours.</h2>
          <p className="lead mx-auto mt-4 max-w-xl">Bring thoughtful technology into your everyday space.</p>
          <div className="mt-8 flex justify-center">
            <Link href="/product" className="btn-primary">Explore GREYDISP</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
