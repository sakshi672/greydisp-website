import crypto from 'node:crypto';
import { notFound, redirect } from 'next/navigation';
import { loadOrderForViewer } from '@/lib/order-access';
import { applyPaymentResult } from '@/lib/orders';
import { sandboxAllowed } from '@/lib/payments';
import { formatINR } from '@/lib/money';

export const metadata = { title: 'Test payment', robots: { index: false } };

/**
 * DEVELOPMENT-ONLY payment simulator. Refuses to run in production (see sandboxAllowed()).
 * It exercises exactly the same confirmation path as a verified gateway payment.
 */
export default async function SandboxPay({ params, searchParams }: { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ t?: string }> }) {
  if (!sandboxAllowed()) notFound();
  const { orderNumber } = await params;
  const { t } = await searchParams;
  const order = await loadOrderForViewer(orderNumber, t);
  if (!order || order.payment_provider !== 'sandbox') notFound();

  async function simulate(formData: FormData) {
    'use server';
    if (!sandboxAllowed()) throw new Error('Sandbox payments are disabled in production.');
    const o = await loadOrderForViewer(orderNumber, t);
    if (!o || o.payment_provider !== 'sandbox') throw new Error('Order not found');
    const outcome = String(formData.get('outcome'));
    if (outcome === 'paid') {
      await applyPaymentResult(o, 'sandbox', { outcome: 'paid', providerPaymentId: `sbx_pay_${crypto.randomBytes(6).toString('hex')}`, amountPaise: o.total_paise });
    } else if (outcome === 'failed') {
      await applyPaymentResult(o, 'sandbox', { outcome: 'failed', providerPaymentId: `sbx_fail_${crypto.randomBytes(6).toString('hex')}`, amountPaise: o.total_paise });
    } else if (outcome === 'pending') {
      await applyPaymentResult(o, 'sandbox', { outcome: 'pending' });
    } else {
      await applyPaymentResult(o, 'sandbox', { outcome: 'cancelled' });
    }
    redirect(`/order/${o.order_number}?t=${o.access_token}`);
  }

  const done = order.status !== 'pending_payment';
  return (
    <div className="min-h-screen bg-paper pb-24 pt-28">
      <div className="container-gd max-w-xl">
        <div className="rounded-2xl border-2 border-dashed border-amber-500 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>TEST MODE — no real money moves.</strong> This simulator only exists in development. Configure Razorpay or Cashfree for real payments (see README).
        </div>
        <div className="card mt-6 p-8">
          <p className="eyebrow">Payment simulator</p>
          <h1 className="mt-3 font-display text-2xl font-medium">Order {order.order_number}</h1>
          <p className="mt-2 text-charcoal/70">Amount: {formatINR(order.total_paise)}</p>
          {done ? (
            <p className="mt-6 text-sm">This order is already {order.status.replace(/_/g, ' ')}.</p>
          ) : (
            <form action={simulate} className="mt-8 grid gap-3">
              <button name="outcome" value="paid" className="btn-primary">Simulate successful payment</button>
              <button name="outcome" value="pending" className="btn-ghost">Simulate pending payment</button>
              <button name="outcome" value="failed" className="btn-ghost">Simulate failed payment</button>
              <button name="outcome" value="cancelled" className="btn-ghost">Cancel payment</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
