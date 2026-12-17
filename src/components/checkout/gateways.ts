'use client';
import type { ClientPaymentInit } from '@/lib/payments/types';

/* Client-side launchers for each gateway. Only public identifiers reach the browser. */

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
    document.body.appendChild(s);
  });
}

async function verify(orderNumber: string, token: string, payload: { params?: Record<string, string>; cancelled?: boolean }) {
  const r = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderNumber, token, ...payload }),
  });
  const d = await r.json().catch(() => ({}));
  return (d.status as string) ?? 'unknown';
}

/** Resolves to 'paid' | 'pending' | 'failed' | 'cancelled' | 'redirected'. */
export async function openPayment(init: ClientPaymentInit, ctx: { orderNumber: string; token: string }): Promise<string> {
  if (init.kind === 'sandbox') {
    window.location.assign(init.url);
    return 'redirected';
  }

  if (init.kind === 'cashfree') {
    await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js');
    const cf = (window as any).Cashfree({ mode: init.mode });
    await cf.checkout({ paymentSessionId: init.paymentSessionId, redirectTarget: '_self' });
    return 'redirected';
  }

  // Razorpay Standard Checkout
  await loadScript('https://checkout.razorpay.com/v1/checkout.js');
  return new Promise((resolve) => {
    let settled = false;
    const rz = new (window as any).Razorpay({
      key: init.keyId,
      amount: init.amountPaise,
      currency: init.currency,
      order_id: init.providerOrderId,
      name: 'GREYDISP',
      description: `Order ${ctx.orderNumber}`,
      prefill: init.prefill,
      theme: { color: '#292929' },
      handler: async (resp: Record<string, string>) => {
        settled = true;
        const status = await verify(ctx.orderNumber, ctx.token, { params: resp });
        resolve(status === 'paid' ? 'paid' : status);
      },
      modal: {
        ondismiss: async () => {
          if (settled) return;
          settled = true;
          await verify(ctx.orderNumber, ctx.token, { cancelled: true });
          resolve('cancelled');
        },
      },
    });
    rz.open();
  });
}
