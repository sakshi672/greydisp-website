'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Re-reads the order from the server while a payment is pending (e.g. waiting for a gateway webhook). */
export function RefreshWhilePending({ pending }: { pending: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!pending) return;
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      router.refresh();
      if (n >= 20) clearInterval(id);
    }, 5000);
    return () => clearInterval(id);
  }, [pending, router]);
  return null;
}
