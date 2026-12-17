'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_PALETTE, getPalette } from '@/lib/palettes';

/** The palette currently applied to <html>, updating live when the switcher changes it. */
export function usePalette() {
  const [id, setId] = useState<string>(DEFAULT_PALETTE);
  useEffect(() => {
    const read = () => setId(document.documentElement.getAttribute('data-palette') || DEFAULT_PALETTE);
    read();
    window.addEventListener('gd:palette', read);
    return () => window.removeEventListener('gd:palette', read);
  }, []);
  return getPalette(id);
}
