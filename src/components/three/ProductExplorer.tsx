'use client';
import { useState } from 'react';
import { LazyCanvas, usePrefersReducedMotion } from './Stage';
import { ViewerScene, type ViewName } from './Viewer';
import { FEATURE_LIST, featureInfo, type FeatureMode } from './eink';
import type { PartName } from './DeviceModel';

export const PARTS: { id: PartName; title: string; detail: string }[] = [
  { id: 'body', title: 'Wooden body', detail: '185 × 125 × 15 mm, internal cavity 8–10 mm' },
  { id: 'display', title: 'E-Ink display', detail: '1.5 mm monochrome panel' },
  { id: 'pcb', title: 'PCB board', detail: '50 × 60 mm' },
  { id: 'battery', title: 'Battery', detail: '51 × 56 mm' },
  { id: 'plate', title: 'Aluminium back plate', detail: '2 mm, with kickstand' },
];

type Tab = 'inside' | 'explore' | 'screens';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'inside', label: 'How it’s made', icon: 'M4 7l8-4 8 4-8 4-8-4zM4 12l8 4 8-4M4 17l8 4 8-4' },
  { id: 'explore', label: '360° view', icon: 'M12 4a8 3.2 0 1 0 0 .01M20 12c0 1.8-3.6 3.2-8 3.2S4 13.8 4 12M12 4v16M16.5 17.5 20 15l-1-3.6' },
  { id: 'screens', label: 'Screens', icon: 'M4 5h16v12H4zM9 21h6M12 17v4' },
];

const VIEWS: { id: ViewName; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'threeQuarter', label: 'Angle' },
  { id: 'left', label: 'Side' },
  { id: 'rear', label: 'Back' },
  { id: 'top', label: 'Top' },
];

const FEATURE_ICONS: Record<FeatureMode, string> = {
  worldclock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 0c2.5 2.6 3.6 5.6 3.6 9s-1.1 6.4-3.6 9m0-18C9.5 5.6 8.4 8.6 8.4 12s1.1 6.4 3.6 9M3.5 9h17M3.5 15h17',
  flipclock: 'M4 5h7v14H4zM13 5h7v14h-7zM4 12h7M13 12h7',
  sports: 'M4 6h16v12H4zM12 6v12M4 10h3v4H4M20 10h-3v4h3',
  photos: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',
  wallpapers: 'M4 4h16v16H4zM4 14c3-3 6 2 9-1s5-1 7 0',
  message: 'M5 5h14v10H9l-4 4zM8.5 9h7M8.5 12h4',
  weather: 'M7 17h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7 17z',
  market: 'M4 19h16M5 15l4-4 3 3 6-7M15 7h3v3',
};

const Icon = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

export interface ProductExplorerProps {
  className?: string;
  canvasClassName?: string;
  label?: string;
  standOnSurface?: boolean;
}

/**
 * The product page's 3D panel. Opens on a slow, looping assembly animation; the tabs below switch
 * to a free 360° view or to the screen designs.
 */
export function ProductExplorer({
  className = '',
  canvasClassName = 'h-[62svh] min-h-[380px]',
  label = 'Interactive 3D model of the GREYDISP E-Ink Display. Drag to rotate, scroll or pinch to zoom.',
  standOnSurface = false,
}: ProductExplorerProps) {
  const reduced = usePrefersReducedMotion();
  const [tab, setTab] = useState<Tab>('inside');
  const [view, setView] = useState<ViewName>('inside');
  const [nonce, setNonce] = useState(0);
  const [standOpen, setStandOpen] = useState(false);
  const [mode, setMode] = useState<FeatureMode>('worldclock');
  const [zoomCmd, setZoomCmd] = useState({ factor: 1, nonce: 0 });
  const [playing, setPlaying] = useState(true);
  const [part, setPart] = useState<number | null>(null);

  const go = (v: ViewName) => { setView(v); setNonce((n) => n + 1); };
  const zoom = (factor: number) => setZoomCmd((z) => ({ factor, nonce: z.nonce + 1 }));
  const pick = (t: Tab) => {
    setTab(t);
    setPart(null);
    setStandOpen(false);
    go(t === 'inside' ? 'inside' : t === 'screens' ? 'front' : 'threeQuarter');
  };

  const looping = tab === 'inside' && playing;
  const caption =
    tab === 'inside' ? (part != null ? `${PARTS[part].title} · ${PARTS[part].detail}` : 'Five parts, assembled and taken apart')
      : tab === 'screens' ? featureInfo(mode).label
        : 'Drag to rotate · Scroll or pinch to zoom';

  const iconBtn = 'grid h-9 w-9 place-items-center rounded-full bg-surface/90 text-charcoal shadow-soft ring-1 ring-stone backdrop-blur transition hover:ring-charcoal/40';

  return (
    <div className={className}>
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-ivory to-studio ring-1 ring-stone/60">
        <LazyCanvas label={label} className={canvasClassName} camera={{ position: [-40, 13, 22], fov: 30 }}>
          <ViewerScene
            spec={{ mode }}
            view={view}
            viewNonce={nonce}
            standOpen={standOpen && tab === 'explore'}
            standOnSurface={standOnSurface && tab === 'explore'}
            reduced={reduced}
            zoomCmd={zoomCmd}
            loopExplode={looping}
            explode={tab === 'inside' ? 1 : 0}
            highlight={tab === 'inside' && part != null ? PARTS[part].id : null}
          />
        </LazyCanvas>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
          <p className="rounded-full bg-paper/85 px-3 py-1.5 text-[11px] text-charcoal/70 ring-1 ring-stone/60 backdrop-blur" aria-live="polite">{caption}</p>
          <div className="pointer-events-auto flex gap-1.5">
            {tab === 'inside' && !reduced && (
              <button onClick={() => setPlaying((p) => !p)} className={iconBtn} aria-label={playing ? 'Pause the animation' : 'Play the animation'}>
                {playing ? (
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M3.5 2v8M8.5 2v8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M3.5 2l6 4-6 4z" fill="currentColor" /></svg>
                )}
              </button>
            )}
            {tab === 'explore' && (
              <>
                <button onClick={() => zoom(0.8)} className={iconBtn} aria-label="Zoom in">
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                </button>
                <button onClick={() => zoom(1.25)} className={iconBtn} aria-label="Zoom out">
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M2 7h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                </button>
              </>
            )}
          </div>
        </div>

        {/* mode switch, on the image */}
        <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
          <div className="flex gap-1 rounded-full bg-surface/90 p-1 shadow-soft ring-1 ring-stone backdrop-blur" role="tablist" aria-label="3D view mode">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => pick(t.id)}
                className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition sm:px-4 ${tab === t.id ? 'bg-charcoal text-paper' : 'text-charcoal/70 hover:text-charcoal'}`}
              >
                <Icon d={t.icon} size={15} />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* controls for the current mode */}
      <div className="mt-5 min-h-[7.5rem]" role="tabpanel">
        {tab === 'inside' && (
          <div>
            <p className="text-sm text-charcoal/60">Tap a part to see where it sits.</p>
            <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Parts">
              {PARTS.map((p, i) => (
                <li key={p.id}>
                  <button
                    onClick={() => setPart(part === i ? null : i)}
                    aria-pressed={part === i}
                    className={`flex h-full w-full items-start gap-2.5 rounded-2xl px-3 py-2.5 text-left ring-1 transition ${part === i ? 'bg-charcoal text-paper ring-charcoal' : 'bg-surface text-charcoal ring-stone hover:ring-charcoal/40'}`}
                  >
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold tabular-nums ${part === i ? 'bg-paper text-charcoal' : 'bg-ivory text-charcoal/70'}`}>{i + 1}</span>
                    <span>
                      <span className="block text-xs font-medium">{p.title}</span>
                      <span className={`mt-0.5 block text-[11px] leading-snug ${part === i ? 'text-paper/70' : 'text-charcoal/50'}`}>{p.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}

        {tab === 'explore' && (
          <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Product views">
            {VIEWS.map((v) => (
              <button key={v.id} onClick={() => { setStandOpen(false); go(v.id); }} className={`chip ${view === v.id && !standOpen ? 'chip-active' : ''}`} aria-pressed={view === v.id && !standOpen}>
                {v.label}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-stone" aria-hidden />
            <button
              onClick={() => { const o = !standOpen; setStandOpen(o); go(o ? 'rearThreeQuarter' : 'threeQuarter'); }}
              className={`chip ${standOpen ? 'chip-active' : ''}`}
              aria-pressed={standOpen}
            >
              {standOpen ? 'Fold the kickstand' : 'Stand it up'}
            </button>
            <p className="mt-2 w-full text-xs text-charcoal/45">The power button and USB-C port are on the left side.</p>
          </div>
        )}

        {tab === 'screens' && (
          <div>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Screen design">
              {FEATURE_LIST.map((f) => (
                <button
                  key={f.mode}
                  role="radio"
                  aria-checked={mode === f.mode}
                  onClick={() => setMode(f.mode)}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-center ring-1 transition ${mode === f.mode ? 'bg-charcoal text-paper ring-charcoal' : 'bg-surface text-charcoal/80 ring-stone hover:ring-charcoal/40'}`}
                >
                  <Icon d={FEATURE_ICONS[f.mode]} />
                  <span className="text-[11px] font-medium leading-tight">{f.label}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 min-h-[1rem] text-xs text-charcoal/45">{featureInfo(mode).sampleNote ?? ''}</p>
          </div>
        )}
      </div>
    </div>
  );
}
