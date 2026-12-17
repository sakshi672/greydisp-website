'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const INDEX = [
  { title: 'Greydisp E-Ink Display', href: '/product', keywords: 'buy shop price product display e-ink order cart' },
  { title: 'Explore the display in 3D', href: '/product#explore', keywords: 'explore 3d rotate zoom kickstand hotspot' },
  { title: 'World Clock', href: '/#world-clock', keywords: 'feature time zones cities world clock' },
  { title: 'Flip Clock', href: '/#flip-clock', keywords: 'feature flip clock time' },
  { title: 'Sports & Cricket Scores', href: '/#scores', keywords: 'feature cricket score sports football tennis' },
  { title: 'Photos', href: '/#photos', keywords: 'feature photos photo frame memories' },
  { title: 'Wallpapers', href: '/#wallpapers', keywords: 'feature wallpaper art' },
  { title: 'Personalised Message', href: '/#message', keywords: 'feature message note quote personal' },
  { title: 'Weather', href: '/product#screens', keywords: 'feature weather forecast temperature' },
  { title: 'Market Tracker', href: '/product#screens', keywords: 'feature market stocks nifty sensex gold bitcoin' },
  { title: 'Design & craftsmanship', href: '/#design', keywords: 'design wood frame kickstand rear panel' },
  { title: 'Specifications & dimensions', href: '/product#specifications', keywords: 'specs dimensions size mm usb-c button exploded' },
  { title: 'Track your order', href: '/track', keywords: 'track order status shipment delivery' },
  { title: 'Your account', href: '/account', keywords: 'account login register profile orders addresses' },
  { title: 'About Greydisp', href: '/about', keywords: 'about brand story' },
  { title: 'Contact us', href: '/contact', keywords: 'contact support help email' },
  { title: 'FAQs', href: '/faq', keywords: 'faq questions help touchscreen' },
  { title: 'Shipping Policy', href: '/shipping-policy', keywords: 'shipping delivery policy' },
  { title: 'Returns and Refund Policy', href: '/returns', keywords: 'returns refund policy' },
  { title: 'Warranty Information', href: '/warranty', keywords: 'warranty guarantee' },
  { title: 'Privacy Policy', href: '/privacy', keywords: 'privacy data' },
  { title: 'Terms and Conditions', href: '/terms', keywords: 'terms conditions legal' },
];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setQ('');
    setTimeout(() => input.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return INDEX.slice(0, 6);
    return INDEX.filter((i) => `${i.title} ${i.keywords}`.toLowerCase().includes(t)).slice(0, 8);
  }, [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] bg-paper/80 backdrop-blur-xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Search"
        >
          <div className="container-gd pt-24" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto max-w-2xl">
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search Greydisp"
                aria-label="Search the site"
                className="w-full border-0 border-b border-charcoal/20 bg-transparent pb-4 font-display text-3xl tracking-tight placeholder:text-charcoal/30 focus:border-walnut focus:outline-none focus:ring-0 sm:text-4xl"
              />
              <ul className="mt-6 divide-y divide-stone">
                {results.map((r) => (
                  <li key={r.title}>
                    <Link href={r.href} onClick={onClose} className="flex items-center justify-between py-4 text-charcoal/80 transition hover:text-charcoal">
                      <span>{r.title}</span>
                      <span aria-hidden>→</span>
                    </Link>
                  </li>
                ))}
                {results.length === 0 && <li className="py-4 text-charcoal/50">No results for “{q}”.</li>}
              </ul>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
