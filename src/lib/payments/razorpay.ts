import 'server-only';
import crypto from 'node:crypto';
import type { PaymentProvider, VerifiedPayment } from './types';

const API = 'https://api.razorpay.com/v1';

function creds() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) throw new Error('Razorpay is selected but RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set.');
  return { keyId, secret, auth: 'Basic ' + Buffer.from(`${keyId}:${secret}`).toString('base64') };
}

function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { auth } = creds();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: auth, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Razorpay ${path} failed: ${res.status} ${JSON.stringify(body?.error ?? body)}`);
  return body as T;
}

function mapStatus(s: string): VerifiedPayment['outcome'] {
  if (s === 'captured') return 'paid';
  if (s === 'failed') return 'failed';
  return 'pending'; // created / authorized: wait for capture (webhook)
}

export const razorpay: PaymentProvider = {
  id: 'razorpay',

  async createPayment(order) {
    const { keyId } = creds();
    const rzOrder = await api<{ id: string; amount: number }>('/orders', {
      method: 'POST',
      body: JSON.stringify({ amount: order.total_paise, currency: 'INR', receipt: order.order_number, notes: { order_id: order.id } }),
    });
    return {
      providerOrderId: rzOrder.id,
      init: {
        kind: 'razorpay',
        keyId,
        providerOrderId: rzOrder.id,
        amountPaise: order.total_paise,
        currency: 'INR',
        prefill: { name: order.full_name, email: order.email, contact: order.phone },
      },
    };
  },

  async verifyReturn(order, p) {
    const { secret } = creds();
    const orderId = p.razorpay_order_id, paymentId = p.razorpay_payment_id, sig = p.razorpay_signature;
    if (!orderId || !paymentId || !sig) return { outcome: 'failed' };
    if (orderId !== order.provider_order_id) throw new Error('Razorpay order id mismatch');
    const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
    if (!safeEqualHex(expected, sig)) throw new Error('Invalid Razorpay signature');
    // Signature proves authenticity; fetch the payment for its authoritative status and amount.
    const pay = await api<{ id: string; status: string; amount: number; order_id: string }>(`/payments/${paymentId}`);
    if (pay.order_id !== orderId) throw new Error('Razorpay payment/order mismatch');
    return { outcome: mapStatus(pay.status), providerPaymentId: pay.id, amountPaise: pay.amount, raw: pay };
  },

  async parseWebhook(raw, headers) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new Error('RAZORPAY_WEBHOOK_SECRET not set');
    const sig = headers.get('x-razorpay-signature') ?? '';
    const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    if (!safeEqualHex(expected, sig)) throw new Error('Invalid webhook signature');
    const evt = JSON.parse(raw);
    const pay = evt?.payload?.payment?.entity;
    if (!pay?.order_id) return null;
    if (evt.event === 'payment.captured' || evt.event === 'order.paid')
      return { providerOrderId: pay.order_id, outcome: 'paid', providerPaymentId: pay.id, amountPaise: pay.amount, raw: evt };
    if (evt.event === 'payment.failed')
      return { providerOrderId: pay.order_id, outcome: 'failed', providerPaymentId: pay.id, amountPaise: pay.amount, raw: evt };
    return null;
  },

  async refund(_order, providerPaymentId, amountPaise) {
    const r = await api<{ id: string; status: string }>(`/payments/${providerPaymentId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ amount: amountPaise, speed: 'normal' }),
    });
    return { providerRefundId: r.id, status: r.status === 'processed' ? 'processed' : 'pending', raw: r };
  },
};
