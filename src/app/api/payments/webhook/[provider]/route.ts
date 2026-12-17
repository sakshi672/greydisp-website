import { NextResponse } from 'next/server';
import { one } from '@/lib/db';
import { applyPaymentResult, type Order } from '@/lib/orders';
import { getProvider } from '@/lib/payments';

/**
 * Gateway webhooks: /api/payments/webhook/razorpay and /api/payments/webhook/cashfree.
 * Signatures are verified against the raw body before anything is processed; processing is idempotent.
 */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await ctx.params;
  if (id !== 'razorpay' && id !== 'cashfree') return NextResponse.json({ error: 'Unknown provider' }, { status: 404 });
  const raw = await req.text();
  let evt;
  try {
    evt = await getProvider(id).parseWebhook(raw, req.headers);
  } catch (e) {
    console.warn(`[webhook:${id}] rejected`, String(e));
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }
  if (!evt) return NextResponse.json({ ok: true, ignored: true });
  const order = await one<Order>(`select * from orders where payment_provider = $1 and provider_order_id = $2`, [id, evt.providerOrderId]);
  if (!order) return NextResponse.json({ ok: true, ignored: 'unknown order' });
  await applyPaymentResult(order, id, evt);
  return NextResponse.json({ ok: true });
}
