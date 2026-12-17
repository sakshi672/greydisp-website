'use client';
import { useEffect } from 'react';
import { useCart } from '../cart/CartProvider';

export function ClearCartWhenPaid({ paid }: { paid: boolean }) {
  const { clear, hydrated } = useCart();
  useEffect(() => {
    if (paid && hydrated) clear();
  }, [paid, hydrated, clear]);
  return null;
}
