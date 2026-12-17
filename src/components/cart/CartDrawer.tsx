'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCart } from './CartProvider';
import { useQuote } from './useQuote';
import { PriceBreakdown } from './PriceBreakdown';
import { formatINR } from '@/lib/money';
import { DeviceThumb } from '../ui/DeviceThumb';
import { QuantityStepper } from '../ui/QuantityStepper';

export function CartDrawer() {
  const { items, open, setOpen, setQuantity, remove, product } = useCart();
  const { quote, loading, error } = useQuote(items, undefined, open);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => closeRef.current?.focus(), 50);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[60] bg-charcoal/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            className="fixed inset-y-0 right-0 z-[61] flex w-full max-w-md flex-col bg-paper shadow-lift"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="flex items-center justify-between border-b border-stone px-6 py-5">
              <h2 className="font-display text-xl font-medium">Your bag</h2>
              <button ref={closeRef} onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-walnut" aria-label="Close bag">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <DeviceThumb className="h-20 w-28 opacity-60" />
                  <p className="mt-6 font-display text-lg">Your bag is empty.</p>
                  <Link href="/product" onClick={() => setOpen(false)} className="btn-primary mt-6">
                    Shop Greydisp
                  </Link>
                </div>
              ) : (
                <ul className="space-y-6">
                  {items.map((it) => {
                    const line = quote?.lines.find((l) => l.productId === it.productId);
                    const name = line?.name ?? product?.name ?? 'Greydisp E-Ink Display';
                    const unit = line?.unitPricePaise ?? product?.pricePaise;
                    const max = line ? Math.max(1, Math.min(10, line.available)) : Math.max(1, product?.maxPerOrder ?? 1);
                    return (
                      <li key={it.productId} className="flex gap-4">
                        <div className="grid h-20 w-24 shrink-0 place-items-center rounded-2xl bg-ivory">
                          <DeviceThumb className="h-12 w-16" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium leading-snug">{name}</p>
                            <button onClick={() => remove(it.productId)} className="text-xs text-charcoal/50 underline-offset-4 hover:text-charcoal hover:underline">
                              Remove
                            </button>
                          </div>
                          <p className="mt-1 text-sm text-charcoal/60">{unit != null ? `${formatINR(unit)} + GST` : '—'} each</p>
                          <div className="mt-3 flex items-center justify-between">
                            <QuantityStepper value={it.quantity} min={1} max={max} onChange={(q) => setQuantity(it.productId, q)} label={name} />
                            <span className="text-sm font-medium tabular-nums">{line ? formatINR(line.lineTotalPaise) : ''}</span>
                          </div>
                          {line?.problem && <p className="mt-2 text-xs text-red-700">{line.problem}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <footer className="border-t border-stone bg-surface/60 px-6 py-6">
                {quote ? <PriceBreakdown quote={quote} /> : <p className="text-sm text-charcoal/60">{loading ? 'Calculating…' : error}</p>}
                {quote?.shipping.status === 'needs_address' && (
                  <p className="mt-3 text-xs text-charcoal/55">Shipping depends on your delivery address and is shown before payment.</p>
                )}
                {quote && quote.problems.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-red-700">
                    {quote.problems.map((p) => <li key={p}>{p}</li>)}
                  </ul>
                )}
                <div className="mt-5 grid gap-3">
                  <Link
                    href="/checkout"
                    onClick={(e) => {
                      if (!quote?.canCheckout) e.preventDefault();
                      else setOpen(false);
                    }}
                    aria-disabled={!quote?.canCheckout}
                    className={`btn-primary w-full ${!quote?.canCheckout ? 'pointer-events-none opacity-40' : ''}`}
                  >
                    Checkout
                  </Link>
                  <button onClick={() => setOpen(false)} className="btn-ghost w-full">
                    Continue shopping
                  </button>
                </div>
              </footer>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
