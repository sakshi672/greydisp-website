'use client';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CHAPTERS, CHAPTER_START, INTRO_SECONDS, TOTAL_WEIGHT, at, chapterLength, poseAt, smooth, window01 } from './choreography';
import { FilmScene, NOTES, newFilmState, type FilmState } from './FilmScene';
import { featureInfo, type FeatureMode } from '../three/features';
import { StaticStory } from './StaticStory';

gsap.registerPlugin(ScrollTrigger);

const INTRO_KEY = 'gd.introSeen';
/** Deliberate actions that skip the opening. Not touchstart (a tap or a held thumb) and not scroll
 *  (mobile browsers fire it on their own when the address bar moves). */
const SKIP_EVENTS = ['wheel', 'keydown', 'touchmove'] as const;

/** Local progress of chapter i (may be <0 or >1 outside it). */
const local = (p: number, i: number) => (p - CHAPTER_START[i]) / chapterLength(i);

const FEATURE_CHAPTERS: { ch: number; mode: FeatureMode; win: [number, number] }[] = [
  { ch: 2, mode: 'worldclock', win: [0.66, 1] },
  { ch: 3, mode: 'flipclock', win: [0.04, 1] },
  { ch: 4, mode: 'sports', win: [0.04, 1] },
  { ch: 5, mode: 'photos', win: [0.04, 1] },
  { ch: 6, mode: 'wallpapers', win: [0.04, 1] },
];
const MESSAGE = 'A little something, just for you.';
/** Height of the slim navigation bar on short (landscape phone) screens; keep in sync with Nav. */
const SHORT_NAV = 48;

/** The six experiences that gather around the product in chapter 2. */
const RING: { label: string; icon: string }[] = [
  { label: 'World Clock', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 0c2.5 2.6 3.6 5.6 3.6 9s-1.1 6.4-3.6 9m0-18C9.5 5.6 8.4 8.6 8.4 12s1.1 6.4 3.6 9M3.5 9h17M3.5 15h17' },
  { label: 'Flip Clock', icon: 'M4 5h7v14H4zM13 5h7v14h-7zM4 12h7M13 12h7' },
  { label: 'Live Scores', icon: 'M4 6h16v12H4zM12 6v12M4 10h3v4H4M20 10h-3v4h3' },
  { label: 'Photos', icon: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01' },
  { label: 'Wallpapers', icon: 'M4 4h16v16H4zM4 14c3-3 6 2 9-1s5-1 7 0' },
  { label: 'Personal Messages', icon: 'M5 5h14v10H9l-4 4zM8.5 9h7M8.5 12h4' },
];

class CanvasBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export function Film() {
  const [mode, setMode] = useState<'pending' | 'film' | 'static'>('pending');
  const [narrow, setNarrow] = useState(false);
  /** Touch devices (phones and tablets, either orientation): lighter rendering. */
  const [lite, setLite] = useState(false);
  /** Phones in landscape: very little height, so text sits beside the product (as on a laptop). */
  const [short, setShort] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const film = !reduced && webglAvailable();
    setMode(film ? 'film' : 'static');
    if (!film) document.documentElement.removeAttribute('data-intro');
    const mq = window.matchMedia('(max-width: 767px)');
    const coarse = window.matchMedia('(pointer: coarse)');
    const land = window.matchMedia('(orientation: landscape) and (max-height: 500px)');
    const on = () => {
      setShort(land.matches);
      setNarrow(mq.matches && !land.matches);
      setLite(mq.matches || coarse.matches || land.matches);
    };
    on();
    [mq, coarse, land].forEach((m) => m.addEventListener('change', on));
    return () => [mq, coarse, land].forEach((m) => m.removeEventListener('change', on));
  }, []);

  if (mode === 'static') return <StaticStory />;
  return (
    <FilmStage
      narrow={narrow}
      lite={lite}
      short={short}
      ready={mode === 'film'}
      onFail={() => { document.documentElement.removeAttribute('data-intro'); setMode('static'); }}
    />
  );
}

/** Film grain for the dark opening (tiny tiled SVG noise). */
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;

function FilmStage({ narrow, lite, short, ready, onFail }: { narrow: boolean; lite: boolean; short: boolean; ready: boolean; onFail: () => void }) {
  const root = useRef<HTMLElement>(null);
  const state = useRef<FilmState>(newFilmState());
  const [active, setActive] = useState(true);
  const el = useRef<Record<string, HTMLElement | null>>({});
  const noteEls = useRef<(HTMLElement | null)[]>([]);
  const reg = (k: string) => (node: HTMLElement | null) => { el.current[k] = node; };

  /* ---- scroll → progress (GSAP ScrollTrigger, scrubbed so it eases and reverses naturally) ---- */
  useEffect(() => {
    if (!ready || !root.current) return;
    const proxy = { p: 0 };
    const tween = gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: narrow ? 0.9 : 1.6 },
      onUpdate: () => { state.current.progress = proxy.p; },
    });
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '100px' });
    io.observe(root.current);
    return () => { tween.scrollTrigger?.kill(); tween.kill(); io.disconnect(); };
  }, [ready, narrow]);

  /* ---- the opening: plays once per visit, any scroll or key hands over to the film ---- */
  useEffect(() => {
    if (!ready) return;
    const s = state.current;
    let seen = false;
    try { seen = sessionStorage.getItem(INTRO_KEY) === '1'; } catch {}
    const html = document.documentElement;
    if (seen || window.scrollY > 40 || location.hash) { s.intro = 1; s.introMix = 0; html.removeAttribute('data-intro'); return; }

    html.setAttribute('data-intro', 'playing');
    s.intro = 0; s.introMix = 1;
    const tl = gsap.to(s, { intro: 1, duration: narrow ? INTRO_SECONDS * 0.72 : INTRO_SECONDS, ease: 'none', onComplete: () => finish(false) });
    let done = false;
    function finish(skipped: boolean) {
      if (done) return;
      done = true;
      try { sessionStorage.setItem(INTRO_KEY, '1'); } catch {}
      html.removeAttribute('data-intro');
      if (skipped) {
        tl.kill();
        gsap.to(s, { introMix: 0, duration: 1.1, ease: 'power2.inOut' });
      } else s.introMix = 0;
      SKIP_EVENTS.forEach((t) => window.removeEventListener(t, skip));
    }
    function skip() { finish(true); }
    SKIP_EVENTS.forEach((t) => window.addEventListener(t, skip, { passive: true }));
    return () => { tl.kill(); finish(true); };
  }, [ready, narrow]);

  /* ---- per-frame DOM overlay (text, ring, background) ---- */
  useEffect(() => {
    const set = (k: string, o: number, extra?: (n: HTMLElement) => void) => {
      const n = el.current[k];
      if (!n) return;
      n.style.opacity = o.toFixed(3);
      n.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      n.style.pointerEvents = o > 0.6 ? 'auto' : 'none';
      extra?.(n);
    };
    /** Decorative layers: opacity only, never take pointer events. */
    const fade = (k: string, o: number) => {
      const n = el.current[k];
      if (!n) return;
      n.style.opacity = o.toFixed(3);
      n.style.visibility = o > 0.005 ? 'visible' : 'hidden';
    };
    const lift = (o: number) => (n: HTMLElement) => { n.style.transform = `translate3d(0, ${((1 - o) * 18).toFixed(1)}px, 0)`; };

    const update = () => {
      const s = state.current;
      const p = s.progress;
      const mix = s.introMix;
      const pose = s.pose ?? poseAt(p);

      // opening, shot like a product film: darkness and letterbox → the frame emerges in a macro
      // pass with a slow rack focus and a light sweeping across the wood → the screen wakes →
      // a long pull-back as the room lights come up and the letterbox opens.
      const it = s.intro;
      const dark = (1 - smooth(0.6, 0.86, it)) * mix; // 1 = night, 0 = the lit page
      const bright = 1 + (Math.min(smooth(0.02, 0.2, it) * 0.62 + smooth(0.5, 0.86, it) * 0.38, 1) - 1) * mix;
      const focus = (1 - smooth(0.03, 0.22, it)) * mix; // rack focus: soft → sharp
      const canvas = el.current.canvas;
      if (canvas) {
        canvas.style.opacity = '1';
        const f: string[] = [];
        // CSS filters over a WebGL canvas are very slow on mobile GPUs (flicker / blank frames in iOS Safari)
        if (!lite) {
          if (bright < 0.995) f.push(`brightness(${bright.toFixed(3)})`, `contrast(${(1 + 0.12 * dark).toFixed(3)})`);
          if (focus > 0.005) f.push(`blur(${(focus * 12).toFixed(2)}px)`);
        }
        canvas.style.filter = f.length ? f.join(' ') : 'none';
      }
      fade('night', dark);
      fade('grain', dark * 0.5);
      const bars = (1 - smooth(0.7, 0.9, it)) * mix;
      ['barTop', 'barBottom'].forEach((k) => {
        const n = el.current[k];
        if (n) n.style.transform = `scaleY(${bars.toFixed(3)})`;
      });
      // two passes of a soft light across the frame
      const sweep = el.current.sweep;
      if (sweep) {
        const a = smooth(0.06, 0.34, it), b = smooth(0.4, 0.66, it);
        const pass = it < 0.37 ? a : b;
        sweep.style.opacity = ((it < 0.37 ? Math.sin(a * Math.PI) : Math.sin(b * Math.PI) * 0.7) * mix).toFixed(3);
        sweep.style.transform = `translate3d(${(-100 + pass * 363).toFixed(2)}%, 0, 0) rotate(14deg)`;
      }
      const card = (k: string, a: number, b: number) => {
        const o = window01(it, a, b, 0.05) * mix;
        fade(k, o);
        const n = el.current[k];
        if (!n) return;
        n.style.transform = `translate3d(0, ${((1 - o) * 10).toFixed(1)}px, 0)`;
        n.style.filter = o < 0.99 ? `blur(${((1 - o) * 6).toFixed(1)}px)` : 'none';
      };
      card('card0', 0.07, 0.3);
      card('card1', 0.33, 0.56);
      fade('skip', smooth(0.04, 0.12, it) * (1 - smooth(0.64, 0.74, it)) * mix);

      const glow = el.current.glow;
      if (glow) glow.style.opacity = ((1 - pose.studio) * (1 - dark)).toFixed(3);
      const studio = el.current.studio;
      if (studio) studio.style.opacity = pose.studio.toFixed(3);

      // 1 · hero
      const heroIn = 1 + (smooth(0.88, 0.99, s.intro) - 1) * mix;
      const heroOut = 1 - smooth(0.25, 0.8, local(p, 0));
      set('hero', heroIn * heroOut, lift(heroIn));
      set('cue', heroIn * (1 - smooth(0.02, 0.2, local(p, 0))));

      // 2 · one product, multiple possibilities
      const t1 = local(p, 1);
      set('ch1', window01(t1, 0.04, 0.96, 0.12), lift(window01(t1, 0.04, 0.96, 0.12)));
      const conv = smooth(0.6, 0.9, t1);
      const W = window.innerWidth, H = window.innerHeight;
      const cx = s.sx * W, cy = s.sy * H;
      // the experiences gather beside the product (device is 185 mm wide vs the 160 mm screen):
      // two columns of three on wide screens, so nothing ever sits under the headline;
      // a ring on phones, where the headline is below the product
      const half = s.sw * W * 0.5 * (185 / 160);
      const rx = Math.min(W * 0.38, half + 40);
      const ry = short ? Math.min((H - SHORT_NAV) * 0.4, half * 0.68 + 40) : Math.min(H * 0.36, half * 0.68 + 50);
      const colX = Math.min(W * 0.5 - 150, half + 70);
      const rowGap = Math.min(H * 0.11, 84);
      RING.forEach((_, k) => {
        const inn = smooth(0.1 + k * 0.05, 0.22 + k * 0.05, t1);
        const out = 1 - smooth(0.82, 0.96, t1);
        const spread = (1 - conv) * (0.88 + 0.12 * inn);
        let dx: number, dy: number;
        if (narrow || short) {
          const a = -Math.PI / 2 + (k / RING.length) * Math.PI * 2 + Math.PI / RING.length;
          dx = Math.cos(a) * rx; dy = Math.sin(a) * ry;
        } else {
          const side = k < 3 ? -1 : 1, row = (k % 3) - 1;
          dx = side * colX; dy = row * rowGap;
        }
        const x = cx + dx * spread, y = cy + dy * spread;
        const n = el.current[`ring${k}`];
        if (!n) return;
        const o = inn * out;
        n.style.opacity = o.toFixed(3);
        n.style.visibility = o > 0.01 ? 'visible' : 'hidden';
        n.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(1 - conv * 0.65).toFixed(3)})`;
      });

      // 3–7 · features (text only once the product has moved aside, so they never overlap)
      const clear = narrow || short ? 1 : smooth(0.6, 0.95, pose.side);
      FEATURE_CHAPTERS.forEach(({ ch, win }) => {
        const o = window01(local(p, ch), win[0], win[1], 0.1) * clear;
        set(`f${ch}`, o, lift(o));
      });

      // 8 · personalised message, typed as the screen writes it
      const t7 = local(p, 7);
      const o7 = window01(t7, 0.06, 1, 0.1) * clear;
      set('f7', o7, lift(o7));
      const typed = el.current.typed;
      if (typed) {
        const nChars = Math.round(MESSAGE.length * smooth(0.14, 0.58, t7));
        const txt = MESSAGE.slice(0, nChars);
        if (typed.textContent !== txt) typed.textContent = txt;
      }

      // 9 · design and craftsmanship
      const t8 = local(p, 8);
      const o8 = window01(t8, 0, 1, 0.05);
      set('ch8', o8, lift(o8));
      const steps: [number, number][] = [[0, 0.2], [0.2, 0.52], [0.52, 0.9], [0.9, 1.01], [0.9, 1.01]];
      steps.forEach(([a, b], k) => {
        const n = el.current[`pt${k}`];
        if (n) n.dataset.active = t8 >= a && t8 < b ? 'true' : 'false';
      });

      // 10 · make it yours
      const o9 = smooth(0.42, 0.66, local(p, 9));
      set('ch9', o9, lift(o9));
    };
    gsap.ticker.add(update);
    return () => gsap.ticker.remove(update);
  }, [narrow, lite, short]);

  const vh = narrow ? 72 : 100;
  const height = `calc(${TOTAL_WEIGHT * vh}svh + 100svh)`;
  const textBox = narrow
    ? 'absolute inset-x-5 bottom-[max(2rem,6svh)] text-center'
    : short
    ? 'absolute left-[max(1.25rem,4vw)] top-[calc(50%+1.5rem)] w-[min(24rem,42vw)] -translate-y-1/2 text-left'
    : 'absolute left-[max(2rem,6vw)] top-1/2 w-[min(28rem,34vw)] -translate-y-1/2';

  return (
    <section ref={root} className="relative bg-paper" style={{ height }} aria-label="GREYDISP — the display, chapter by chapter">
      {/* in-page anchors (nav links and the hero's call to action land on the right moment) */}
      {CHAPTERS.map((c, i) => (
        <span key={c.id} id={c.id === 'top' ? undefined : c.id} aria-hidden className="absolute left-0 w-px" style={{ top: `calc((100% - 100svh) * ${at(i, c.anchorAt).toFixed(4)})` }} />
      ))}

      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* backgrounds */}
        <div className="absolute inset-0 bg-paper" />
        <div ref={reg('glow')} className="absolute inset-0 opacity-0" style={{ background: 'radial-gradient(60% 55% at 50% 42%, rgb(var(--c-glow)) 0%, rgb(var(--c-paper) / 0) 70%)' }} />
        <div ref={reg('studio')} className="absolute inset-0 opacity-0" style={{ background: 'radial-gradient(75% 70% at 55% 45%, rgb(var(--c-paper)) 0%, rgb(var(--c-studio)) 100%)' }} />
        {/* opening: night */}
        <div ref={reg('night')} className="pointer-events-none absolute inset-0" style={{ opacity: 0, visibility: 'hidden', background: 'radial-gradient(70% 60% at 50% 46%, #1a1a1c 0%, #0c0c0d 62%, #050505 100%)' }} />

        {/* the product */}
        <div ref={reg('canvas')} className="absolute inset-0" style={{ opacity: 0 }}>
          {ready && (
            <CanvasBoundary onError={onFail}>
              <Canvas
                frameloop={active ? 'always' : 'never'}
                dpr={[1, lite ? 1.25 : 1.8]}
                camera={{ fov: narrow ? 34 : 30, position: [0, 0, 46], near: 0.5, far: 500 }}
                gl={{ antialias: !lite, alpha: true, powerPreference: 'high-performance' }}
                onCreated={({ gl }) => {
                  gl.setClearColor(0x000000, 0);
                  // phones drop the WebGL context under memory pressure: show the static story instead of a blank canvas
                  gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onFail(); }, { once: true });
                }}
                aria-hidden
              >
                <FilmScene state={state} narrow={narrow} lite={lite} short={short} notes={noteEls} />
              </Canvas>
            </CanvasBoundary>
          )}
        </div>
        {/* opening: light sweep, grain, letterbox, title cards */}
        {/* blend-mode layers over WebGL are skipped on phones (slow / buggy in mobile Safari) */}
        {!lite && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div
            ref={reg('sweep')}
            className="absolute -inset-y-1/4 left-0 w-[38%]"
            style={{ opacity: 0, mixBlendMode: 'soft-light', background: 'linear-gradient(90deg, transparent 0%, rgba(255,240,220,0.55) 45%, rgba(255,250,240,0.9) 50%, rgba(255,240,220,0.55) 55%, transparent 100%)' }}
          />
        </div>
        )}
        {!lite && <div ref={reg('grain')} className="pointer-events-none absolute inset-0 mix-blend-overlay" aria-hidden style={{ opacity: 0, visibility: 'hidden', backgroundImage: GRAIN }} />}
        <div ref={reg('barTop')} className="pointer-events-none absolute inset-x-0 top-0 h-[11svh] origin-top bg-[#050505]" aria-hidden style={{ transform: 'scaleY(0)' }} />
        <div ref={reg('barBottom')} className="pointer-events-none absolute inset-x-0 bottom-0 h-[11svh] origin-bottom bg-[#050505]" aria-hidden style={{ transform: 'scaleY(0)' }} />
        {['Designed to be seen.', 'Crafted to belong.'].map((t, k) => (
          <p
            key={t}
            ref={reg(`card${k}`)}
            className="pointer-events-none absolute inset-x-0 bottom-0 flex h-[11svh] items-center justify-center text-center font-display text-lg font-light tracking-[0.04em] text-white/90 sm:text-xl"
            style={{ opacity: 0, visibility: 'hidden' }}
            aria-hidden
          >
            {t}
          </p>
        ))}
        <p ref={reg('skip')} className={`pointer-events-none absolute ${narrow ? 'top-[4svh]' : 'bottom-[4svh]'} right-[max(1.25rem,4vw)] text-[10px] uppercase tracking-[0.3em] text-white/45`} style={{ opacity: 0, visibility: 'hidden' }} aria-hidden>
          Scroll to skip
        </p>

        {NOTES.map((n, k) => (
          <div
            key={n.text}
            ref={(node) => { noteEls.current[k] = node; }}
            className={`pointer-events-none absolute left-0 top-0 flex items-center gap-2 whitespace-nowrap ${n.flip ? 'flex-row-reverse' : ''}`}
            style={{ opacity: 0, visibility: 'hidden' }}
          >
            <span className="block h-px w-6 bg-charcoal/45 sm:w-10" />
            <span className="rounded-full bg-surface/90 px-3 py-1.5 text-[11px] font-medium tracking-wide text-charcoal shadow-soft ring-1 ring-stone backdrop-blur">{n.text}</span>
          </div>
        ))}

        {/* 1 · hero */}
        <div ref={reg('hero')} className={short ? textBox : 'absolute inset-x-0 bottom-[max(2rem,7svh)] text-center'} style={{ opacity: 0 }}>
          <div className={short ? '' : 'container-gd'}>
            <h1 className="sr-only">GREYDISP — Technology, thoughtfully displayed.</h1>
            <p className="eyebrow tracking-[0.42em]" aria-hidden>Greydisp</p>
            <p className="mx-auto mt-3 max-w-4xl font-display text-[2rem] font-medium leading-[1.05] tracking-[-0.025em] sm:text-[2.6rem] lg:text-[3.4rem] [@media(max-height:720px)]:text-[2.2rem] [@media(max-height:500px)]:text-[1.5rem]" aria-hidden>
              Technology, thoughtfully displayed.
            </p>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-charcoal/65 sm:text-base [@media(max-height:500px)]:hidden">
              One display. Multiple experiences. A more thoughtful way to stay connected.
            </p>
            <a href="#features" className="btn-primary mt-6 [@media(max-height:500px)]:mt-3">Discover GREYDISP</a>
          </div>
        </div>
        <div ref={reg('cue')} className="pointer-events-none absolute bottom-4 left-1/2 hidden h-8 w-px -translate-x-1/2 overflow-hidden sm:block" aria-hidden style={{ opacity: 0 }}>
          <span className="block h-3 w-px animate-scroll-cue bg-charcoal/50" />
        </div>

        {/* 2 · one product, multiple possibilities */}
        <div ref={reg('ch1')} className={short ? textBox : `absolute inset-x-0 text-center ${narrow ? 'bottom-[max(2rem,7svh)]' : 'top-[13svh]'}`} style={{ opacity: 0, visibility: 'hidden' }}>
          <div className={short ? '' : 'container-gd'}>
            <p className="eyebrow">One product. Multiple possibilities.</p>
            <h2 className="film-title mx-auto mt-4 max-w-3xl">One beautifully crafted display. Multiple ways to make it yours.</h2>
          </div>
        </div>
        {RING.map((r, k) => (
          <div key={r.label} ref={reg(`ring${k}`)} className={`pointer-events-none absolute left-0 top-0 flex items-center gap-2.5 whitespace-nowrap ${k < 3 ? 'md:flex-row-reverse' : ''}`} style={{ opacity: 0, visibility: 'hidden' }} aria-hidden>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-surface/80 text-charcoal shadow-soft ring-1 ring-stone backdrop-blur">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d={r.icon} /></svg>
            </span>
            <span className={`hidden text-[13px] font-medium text-charcoal/80 ${short ? '' : 'sm:inline'}`}>{r.label}</span>
          </div>
        ))}
        <ul className="sr-only">{RING.map((r) => <li key={r.label}>{r.label}</li>)}</ul>

        {/* 3–7 · features */}
        {FEATURE_CHAPTERS.map(({ ch, mode }, k) => {
          const f = featureInfo(mode);
          return (
            <div key={mode} ref={reg(`f${ch}`)} className={textBox} style={{ opacity: 0, visibility: 'hidden' }}>
              <p className="eyebrow">
                <span className="tabular-nums text-charcoal/40">0{k + 1}</span>
                <span className="mx-2 text-charcoal/25">/</span>
                {f.label}
              </p>
              <h2 className="film-title mt-4">{f.headline}</h2>
              <p className="film-lead mt-4">{f.description}</p>
              {f.sampleNote && <p className="mt-4 text-xs text-charcoal/45">{f.sampleNote}</p>}
            </div>
          );
        })}

        {/* 8 · personalised message */}
        <div ref={reg('f7')} className={textBox} style={{ opacity: 0, visibility: 'hidden' }}>
          <p className="eyebrow">
            <span className="tabular-nums text-charcoal/40">06</span>
            <span className="mx-2 text-charcoal/25">/</span>
            {featureInfo('message').label}
          </p>
          <h2 className="film-title mt-4 min-h-[2.2em]" aria-label={MESSAGE}>
            <span ref={reg('typed')} aria-hidden />
            <span aria-hidden className="ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-[0.12em] animate-pulse bg-walnut" />
          </h2>
          <p className="film-lead mt-4">{featureInfo('message').description}</p>
        </div>

        {/* 9 · design and craftsmanship */}
        <div ref={reg('ch8')} className={narrow ? 'absolute inset-x-5 bottom-[max(1.5rem,5svh)] text-center' : 'absolute left-[max(2rem,6vw)] top-1/2 w-[min(26rem,34vw)] -translate-y-1/2'} style={{ opacity: 0, visibility: 'hidden' }}>
          <p className="eyebrow">Design &amp; craftsmanship</p>
          <h2 className="film-title mt-4">Designed to be seen. Crafted to belong.</h2>
          <ul className={`mt-6 space-y-2 text-sm [@media(max-height:500px)]:hidden ${narrow ? 'hidden' : ''}`}>
            {['Natural wooden frame', 'Slim profile, simple controls', 'Integrated rear kickstand', 'Minimalist E-Ink display', 'Understated design'].map((t, k) => (
              <li key={t} ref={reg(`pt${k}`)} data-active="false" className="flex items-center gap-3 text-charcoal/45 transition-colors duration-500 data-[active=true]:text-charcoal">
                <span className="h-px w-5 bg-current" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        {/* 10 · make it yours */}
        <div ref={reg('ch9')} className={short ? textBox : 'absolute inset-x-0 bottom-[max(2.5rem,9svh)] text-center'} style={{ opacity: 0, visibility: 'hidden' }}>
          <div className={short ? '' : 'container-gd'}>
            <h2 className="h-display [@media(max-height:500px)]:text-[1.6rem]">Make it yours.</h2>
            <p className="lead mx-auto mt-4 max-w-xl [@media(max-height:500px)]:mt-2 [@media(max-height:500px)]:text-sm">Bring thoughtful technology into your everyday space.</p>
            <div className={`mt-8 flex [@media(max-height:500px)]:mt-4 ${short ? 'justify-start' : 'justify-center'}`}>
              <Link href="/product" className="btn-primary">Explore GREYDISP</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
