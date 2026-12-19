'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Logo } from './Logo';
import { useCart } from '../cart/CartProvider';
import { SearchOverlay } from './SearchOverlay';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/product#explore', label: 'Explore' },
  { href: '/#features', label: 'Features' },
  { href: '/product#specifications', label: 'Specifications' },
  { href: '/about', label: 'About' },
];

function Icon({ d, label }: { d: string; label: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <title>{label}</title>
      <path d={d} />
    </svg>
  );
}

export function Nav() {
  const { count, setOpen, hydrated } = useCart();
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (path?.startsWith('/admin')) return null;

  const iconBtn = 'relative grid h-10 w-10 place-items-center rounded-full text-charcoal transition hover:bg-charcoal/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walnut';

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-charcoal focus:px-4 focus:py-2 focus:text-paper">
        Skip to content
      </a>
      <header
        data-site-header
        className={`fixed inset-x-0 top-0 z-50 print:hidden ${
          scrolled || menu ? 'bg-paper/85 shadow-[0_1px_0_rgb(var(--c-charcoal)/0.06)] backdrop-blur-xl' : 'bg-transparent'
        }`}
      >
        <nav className="container-gd flex h-16 items-center justify-between gap-4 lg:h-[72px] [@media(orientation:landscape)_and_(max-height:500px)]:h-12" aria-label="Main">
          <div className="flex flex-1 items-center">
            <Link href="/" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walnut" aria-label="GREYDISP home">
              <Logo />
            </Link>
          </div>
          <ul className="hidden items-center gap-8 lg:flex">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-[13px] font-medium text-charcoal/70 transition hover:text-charcoal">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-1 items-center justify-end gap-1">
            <button className={iconBtn} onClick={() => setSearch(true)} aria-label="Search">
              <Icon label="Search" d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm10 2-4.35-4.35" />
            </button>
            <Link href="/account" className={`${iconBtn} hidden sm:grid`} aria-label="Account">
              <Icon label="Account" d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" />
            </Link>
            <button className={iconBtn} onClick={() => setOpen(true)} aria-label={`Shopping bag, ${count} item${count === 1 ? '' : 's'}`}>
              <Icon label="Bag" d="M6 7h12l1 14H5L6 7zm3 0V6a3 3 0 0 1 6 0v1" />
              {hydrated && count > 0 && (
                <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-walnut px-1 text-[10px] font-semibold text-paper" aria-hidden>
                  {count}
                </span>
              )}
            </button>
            <Link href="/product" className="btn-primary btn-sm ml-2 hidden sm:inline-flex">
              Buy Now
            </Link>
            <button className={`${iconBtn} lg:hidden`} onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="mobile-menu" aria-label="Menu">
              <Icon label="Menu" d={menu ? 'M6 6l12 12M18 6L6 18' : 'M4 8h16M4 16h16'} />
            </button>
          </div>
        </nav>
        <AnimatePresence>
          {menu && (
            <motion.div
              id="mobile-menu"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden lg:hidden"
            >
              <ul className="container-gd space-y-1 pb-8 pt-2">
                {[...LINKS, { href: '/product', label: 'Shop' }, { href: '/account', label: 'Account' }, { href: '/track', label: 'Track order' }].map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={() => setMenu(false)} className="block border-b border-stone/70 py-4 font-display text-2xl tracking-tight">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      <SearchOverlay open={search} onClose={() => setSearch(false)} />
    </>
  );
}
