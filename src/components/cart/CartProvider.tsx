'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { PublicProduct } from '@/lib/products';

export interface CartItem {
  productId: string;
  quantity: number;
}

interface CartCtx {
  items: CartItem[];
  count: number;
  hydrated: boolean;
  product: PublicProduct | null;
  open: boolean;
  setOpen: (o: boolean) => void;
  add: (productId: string, qty?: number) => void;
  setQuantity: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const Ctx = createContext<CartCtx | null>(null);
const KEY = 'gd.cart.v1';

function read(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((i) => typeof i?.productId === 'string' && Number.isInteger(i?.quantity) && i.quantity > 0).slice(0, 20)
      : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children, product }: { children: ReactNode; product: PublicProduct | null }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setItems(read());
    setHydrated(true);
    const onStorage = (e: StorageEvent) => e.key === KEY && setItems(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable: cart lives for this tab only */
    }
  }, [items, hydrated]);

  const cap = useCallback((productId: string, q: number) => {
    const max = product && product.id === productId ? Math.max(1, product.maxPerOrder) : 10;
    return Math.max(1, Math.min(max, Math.floor(q)));
  }, [product]);

  const add = useCallback((productId: string, qty = 1) => {
    setItems((cur) => {
      const found = cur.find((i) => i.productId === productId);
      if (found) return cur.map((i) => (i.productId === productId ? { ...i, quantity: cap(productId, i.quantity + qty) } : i));
      return [...cur, { productId, quantity: cap(productId, qty) }];
    });
  }, [cap]);
  const setQuantity = useCallback((productId: string, qty: number) => {
    setItems((cur) => cur.map((i) => (i.productId === productId ? { ...i, quantity: cap(productId, qty) } : i)));
  }, [cap]);
  const remove = useCallback((productId: string) => setItems((cur) => cur.filter((i) => i.productId !== productId)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartCtx>(
    () => ({ items, count: items.reduce((s, i) => s + i.quantity, 0), hydrated, product, open, setOpen, add, setQuantity, remove, clear }),
    [items, hydrated, product, open, add, setQuantity, remove, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart must be used inside CartProvider');
  return c;
}
