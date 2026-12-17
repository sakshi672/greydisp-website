import 'server-only';
import crypto from 'node:crypto';
import type { PaymentProvider } from './types';

const VERSION = '2023-08-01';

function env() {
  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  const mode = process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox';
  if (!appId || !secret) throw new Error('Cashfree is selected but CASHFREE_APP_ID / CASHFREE_SECRET_KEY are not set.');
  const base = mode === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
  return { appId, secret, mode, base } as const;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { appId, secret, base } = env();
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      'x-client-id': appId,
      'x-client-secret': secret,
      'x-api-version': VERSION,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Cashfree ${path} failed: ${res.status} ${JSON.stringify(body)}`);
  return body as T;
}

const toPaise = (rupees: number) => Math.round(Number(rupees) * 100);

export const cashfree: PaymentProvider = {
  id: 'cashfree',

  async createPayment(order, returnUrl) {
    const { mode } = env();
    const o = await api<{ order_id: string; payment_session_id: string }>('/orders', {
      method: 'POST',
      body: JSON.stringify({
        order_id: order.order_number,
        order_amount: order.total_paise / 100,
        order_currency: 'INR',
        customer_details: {
          customer_id: `c_${order.id.replace(/-/g, '').slice(0, 20)}`,
          customer_name: order.full_name,
          customer_email: order.email,
          customer_phone: order.phone,
        },
        order_meta: { return_url: returnUrl },
      }),
    });
    return { providerOrderId: o.order_id, init: { kind: 'cashfree', mode, paymentSessionId: o.payment_session_id } };
  },

  async verifyReturn(order) {
    const id = order.provider_order_id ?? order.order_number;
    const o = await api<{ order_status: string; order_amount: number }>(`/orders/${encodeURIComponent(id)}`);
    if (o.order_status === 'PAID') {
      const pays = await api<Array<{ cf_payment_id: number | string; payment_status: string; payment_amount: number }>>(
        `/orders/${encodeURIComponent(id)}/payments`,
      );
      const ok = pays.find((p) => p.payment_status === 'SUCCESS');
      if (!ok) return { outcome: 'pending', raw: o };
      return { outcome: 'paid', providerPaymentId: String(ok.cf_payment_id), amountPaise: toPaise(ok.payment_amount), raw: { order: o, payment: ok } };
    }
    if (o.order_status === 'EXPIRED' || o.order_status === 'TERMINATED') return { outcome: 'failed', raw: o };
    return { outcome: 'pending', raw: o };
  },

  async parseWebhook(raw, headers) {
    const { secret } = env();
    const ts = headers.get('x-webhook-timestamp') ?? '';
    const sig = headers.get('x-webhook-signature') ?? '';
    const expected = crypto.createHmac('sha256', secret).update(ts + raw).digest('base64');
    const a = Buffer.from(expected), b = Buffer.from(sig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error('Invalid webhook signature');
    const evt = JSON.parse(raw);
    const orderId = evt?.data?.order?.order_id;
    const pay = evt?.data?.payment;
    if (!orderId || !pay) return null;
    const status = String(pay.payment_status);
    const outcome = status === 'SUCCESS' ? 'paid' : status === 'FAILED' ? 'failed' : status === 'USER_DROPPED' ? 'cancelled' : 'pending';
    return { providerOrderId: orderId, outcome, providerPaymentId: String(pay.cf_payment_id), amountPaise: toPaise(pay.payment_amount), raw: evt };
  },

  async refund(order, _providerPaymentId, amountPaise) {
    const id = order.provider_order_id ?? order.order_number;
    const refundId = `rf_${order.order_number}_${Date.now()}`;
    const r = await api<{ cf_refund_id: string; refund_status: string }>(`/orders/${encodeURIComponent(id)}/refunds`, {
      method: 'POST',
      body: JSON.stringify({ refund_amount: amountPaise / 100, refund_id: refundId }),
    });
    return { providerRefundId: String(r.cf_refund_id ?? refundId), status: r.refund_status === 'SUCCESS' ? 'processed' : 'pending', raw: r };
  },
};
