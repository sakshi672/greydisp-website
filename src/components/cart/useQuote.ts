'use client';
import { useEffect, useState } from 'react';
import type { CartItem } from './CartProvider';

export interface QuoteDTO {
  lines: { productId: string; name: string; unitPricePaise: number; quantity: number; lineTotalPaise: number; available: number; problem?: string }[];
  subtotalPaise: number;
  shipping: { status: 'ok' | 'needs_address' | 'not_configured' | 'not_serviceable'; paise: number | null; label: string };
  gst: { status: 'ok' | 'not_configured'; rateBps: number | null; paise: number | null; cgst: number; sgst: number; igst: number; onShipping: boolean };
  totalPaise: number | null;
  canCheckout: boolean;
  problems: string[];
}

/** Server-validated pricing for the current bag (prices, GST, shipping, stock never come from the client). */
export function useQuote(items: CartItem[], address?: { state?: string; pin?: string }, enabled = true) {
  const [quote, setQuote] = useState<QuoteDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify({ items, address });
  useEffect(() => {
    if (!enabled) return;
    if (items.length === 0) {
      setQuote(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      fetch('/api/cart/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, address }),
        signal: ctrl.signal,
      })
        .then(async (r) => {
          if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? 'Could not price your bag.');
          return r.json();
        })
        .then((q: QuoteDTO) => {
          setQuote(q);
          setError(null);
        })
        .catch((e) => {
          if (e.name !== 'AbortError') setError(String(e.message ?? e));
        })
        .finally(() => setLoading(false));
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  return { quote, loading, error };
}
