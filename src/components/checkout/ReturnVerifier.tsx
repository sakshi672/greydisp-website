'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export function ReturnVerifier({ orderNumber, token }: { orderNumber: string; token: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState('Confirming your payment with our payment partner…');
  useEffect(() => {
    if (!orderNumber || !token) {
      setMsg('Missing order details.');
      return;
    }
    fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber, token, params: {} }),
    })
      .catch(() => null)
      .finally(() => router.replace(`/order/${orderNumber}?t=${token}`));
  }, [orderNumber, token, router]);
  return (
    <div className="text-center" role="status">
      <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-stone border-t-walnut" aria-hidden />
      <p className="mt-4 text-charcoal/70">{msg}</p>
    </div>
  );
}
