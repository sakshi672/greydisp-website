'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_PALETTE, PALETTES, PALETTE_STORAGE_KEY, type PaletteId } from '@/lib/palettes';

/**
 * Design-review tool for comparing colour palettes on the real pages.
 * Shown in development (or with NEXT_PUBLIC_PALETTE_SWITCHER=on); hidden in production by default.
 * A palette can also be shared as a link: ?palette=midnight
 */
export function PaletteSwitcher() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<PaletteId>(DEFAULT_PALETTE);

  useEffect(() => {
    const cur = document.documentElement.getAttribute('data-palette') as PaletteId | null;
    if (cur) setActive(cur);
  }, []);

  const choose = (id: PaletteId) => {
    setActive(id);
    document.documentElement.setAttribute('data-palette', id);
    try { localStorage.setItem(PALETTE_STORAGE_KEY, id); } catch {}
    window.dispatchEvent(new CustomEvent('gd:palette', { detail: id }));
  };

  const current = PALETTES.find((p) => p.id === active)!;
  return (
    <div className="fixed bottom-4 right-4 z-[60] print:hidden">
      {open && (
        <div id="palette-panel" className="mb-2 w-[min(92vw,340px)] rounded-2xl bg-surface p-3 shadow-lift ring-1 ring-stone" role="radiogroup" aria-label="Colour palette">
          <p className="px-2 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-charcoal/50">Compare palettes</p>
          {PALETTES.map((p) => (
            <button
              key={p.id}
              role="radio"
              aria-checked={active === p.id}
              onClick={() => choose(p.id)}
              className={`flex w-full items-start gap-3 rounded-xl p-2 text-left transition ${active === p.id ? 'bg-ivory ring-1 ring-charcoal/20' : 'hover:bg-ivory/60'}`}
            >
              <span className="mt-0.5 flex shrink-0 overflow-hidden rounded-md ring-1 ring-black/10" aria-hidden>
                {(['ivory', 'charcoal', 'walnut', 'slate', 'signal'] as const).map((t) => (
                  <span key={t} className="h-7 w-3.5" style={{ background: p.tokens[t] }} />
                ))}
              </span>
              <span>
                <span className="block text-sm font-medium text-charcoal">{p.name}</span>
                <span className="mt-0.5 block text-xs leading-snug text-charcoal/60">{p.summary}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="palette-panel"
        className="ml-auto flex items-center gap-2 rounded-full bg-surface py-2 pl-2 pr-4 text-xs font-medium text-charcoal shadow-lift ring-1 ring-stone"
      >
        <span className="flex overflow-hidden rounded-full ring-1 ring-black/10" aria-hidden>
          {(['ivory', 'charcoal', 'walnut'] as const).map((t) => (
            <span key={t} className="h-5 w-2.5" style={{ background: current.tokens[t] }} />
          ))}
        </span>
        Palette: {current.name}
      </button>
    </div>
  );
}
