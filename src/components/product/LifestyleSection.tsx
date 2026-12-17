'use client';
import { LazyCanvas, usePrefersReducedMotion } from '../three/Stage';
import { LifestyleScene, type Environment3D } from '../three/Lifestyle';
import { Reveal } from '../ui/Reveal';

const ENVS: { env: Environment3D; eyebrow: string; shows: string; title: string; text: string }[] = [
  {
    env: 'workspace', eyebrow: 'On your desk', shows: 'World Clock',
    title: 'Know when your team is online.',
    text: 'A call with Dubai, a client in London, family in Toronto. Next to your laptop, the World Clock shows the time in every city you care about, so you can check at a glance instead of opening another tab.',
  },
  {
    env: 'living', eyebrow: 'In your living room', shows: 'Photos',
    title: 'Get your favourite photo out of your phone.',
    text: 'That one picture from the trip, or of the family together. On the sideboard, GREYDISP shows it in soft monochrome, looking more like a print than a screen, so it sits quietly in the room.',
  },
  {
    env: 'personal', eyebrow: 'By your bed', shows: 'Flip Clock',
    title: 'Check the time without picking up your phone.',
    text: 'Late at night or first thing in the morning, glance at the Flip Clock on your bedside table. No notifications, no scrolling: just the time, on a calm, paper-like screen.',
  },
];

export function LifestyleSection() {
  const reduced = usePrefersReducedMotion();
  return (
    <section className="bg-ivory py-24 lg:py-32" aria-labelledby="lifestyle-title">
      <div className="container-gd">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">In your space</p>
          <h2 id="lifestyle-title" className="h-section mt-4">Made for the moments that matter.</h2>
          <p className="lead mt-4">The same display on a desk, a sideboard or a bedside table, each time showing whatever makes sense there.</p>
        </Reveal>
        <div className="mt-14 space-y-20 lg:space-y-28">
          {ENVS.map((e, i) => (
            <div key={e.env} className={`grid items-center gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-14 ${i % 2 ? 'lg:[&>*:first-child]:order-2 lg:grid-cols-[1fr_1.6fr]' : ''}`}>
              <div className="overflow-hidden rounded-[2rem] ring-1 ring-stone/60">
                <LazyCanvas label={`GREYDISP ${e.eyebrow.toLowerCase()}, showing the ${e.shows}`} className="h-[52svh] min-h-[340px]" camera={{ position: [6, 14, 52], fov: 32 }}>
                  <LifestyleScene env={e.env} reduced={reduced} />
                </LazyCanvas>
              </div>
              <Reveal>
                <p className="eyebrow">{e.eyebrow}</p>
                <h3 className="mt-3 font-display text-2xl font-medium tracking-tight sm:text-3xl">{e.title}</h3>
                <p className="mt-4 leading-relaxed text-charcoal/70">{e.text}</p>
                <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1.5 text-xs text-charcoal/65 ring-1 ring-stone">
                  <span className="h-1.5 w-1.5 rounded-full bg-walnut" aria-hidden />
                  On the display: {e.shows}
                </p>
              </Reveal>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
