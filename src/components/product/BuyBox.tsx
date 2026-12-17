'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '../cart/CartProvider';
import { QuantityStepper } from '../ui/QuantityStepper';
import type { PublicProduct } from '@/lib/products';

export function BuyBox({ product }: { product: PublicProduct }) {
  const { add, setOpen, items } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const inBag = items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const max = Math.max(0, product.maxPerOrder - inBag);
  const out = product.stockState === 'out_of_stock';

  return (
    <div className="mt-8">
      <p className="flex items-center gap-2 text-sm" aria-live="polite">
        <span className={`h-2 w-2 rounded-full ${out ? 'bg-charcoal/30' : product.stockState === 'low_stock' ? 'bg-amber-600' : 'bg-emerald-600'}`} aria-hidden />
        {out ? 'Currently out of stock' : product.stockState === 'low_stock' ? `Low stock — ${product.lowStockRemaining} left` : 'In stock'}
      </p>
      {!out && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <QuantityStepper value={Math.min(qty, Math.max(1, max))} min={1} max={Math.max(1, max)} onChange={setQty} label={product.name} />
          {inBag > 0 && <span className="text-xs text-charcoal/55">{inBag} already in your bag</span>}
        </div>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <button
          className="btn-ghost"
          disabled={out || max <= 0}
          onClick={() => {
            add(product.id, Math.min(qty, max));
            setOpen(true);
          }}
        >
          Add to Bag
        </button>
        <button
          className="btn-primary"
          disabled={out || (max <= 0 && inBag === 0)}
          onClick={() => {
            if (max > 0) add(product.id, Math.min(qty, max));
            router.push('/checkout');
          }}
        >
          Buy Now
        </button>
      </div>
      {!out && max <= 0 && <p className="mt-3 text-xs text-charcoal/55">You have the maximum available quantity in your bag.</p>}
    </div>
  );
}
