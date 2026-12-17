import { NextResponse } from 'next/server';
import { z } from 'zod';
import { loadOrderForViewer } from '@/lib/order-access';
import { applyPaymentResult, getOrderByNumber } from '@/lib/orders';
import { getProvider } from '@/lib/payments';
import type { OrderForPayment } from '@/lib/payments/types';

const body = z.object({
  orderNumber: z.string().max(40),
  token: z.string().max(64),
  params: z.record(z.string().max(512)).default({}),
  cancelled: z.boolean().optional(),
});

/**
 * Called by the browser after the gateway returns. The result is never trusted:
 * the provider adapter verifies signatures and/or asks the gateway server-to-server.
 */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const order = await loadOrderForViewer(parsed.data.orderNumber, parsed.data.token);
  if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  if (order.payment_status === 'paid') return NextResponse.json({ status: 'paid' });

  try {
    const provider = getProvider(order.payment_provider);
    if (parsed.data.cancelled) {
      // The customer closed the payment window: release the reservation. If the gateway later
      // reports a captured payment (webhook), confirmPaid still confirms the order idempotently.
      await applyPaymentResult(order, provider.id, { outcome: 'cancelled' });
    } else {
      const v = await provider.verifyReturn(order as OrderForPayment, parsed.data.params);
      await applyPaymentResult(order, provider.id, v);
    }
  } catch (e) {
    console.error('[payments/verify]', e);
    return NextResponse.json({ error: 'Payment could not be verified.' }, { status: 400 });
  }
  const fresh = await getOrderByNumber(order.order_number);
  return NextResponse.json({ status: fresh?.payment_status, orderStatus: fresh?.status });
}
