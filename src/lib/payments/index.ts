import 'server-only';
import crypto from 'node:crypto';
import { razorpay } from './razorpay';
import { cashfree } from './cashfree';
import type { PaymentProvider, ProviderId } from './types';

/**
 * Development-only payment simulator. It can never run in a production deployment:
 * it is refused whenever NODE_ENV=production, unless ALLOW_SANDBOX_PAYMENTS=true is set
 * on a non-production host (e.g. testing `next start` locally). VERCEL_ENV=production always refuses it.
 */
export function sandboxAllowed(): boolean {
  if (process.env.VERCEL_ENV === 'production') return false;
  if (process.env.NODE_ENV !== 'production') return true;
  return process.env.ALLOW_SANDBOX_PAYMENTS === 'true';
}

const sandbox: PaymentProvider = {
  id: 'sandbox',
  async createPayment(order) {
    if (!sandboxAllowed()) throw new Error('Sandbox payments are disabled in production.');
    return {
      providerOrderId: `sbx_${crypto.randomBytes(8).toString('hex')}`,
      init: { kind: 'sandbox', url: `/checkout/sandbox/${order.order_number}?t=${order.access_token}` },
    };
  },
  async verifyReturn() {
    return { outcome: 'pending' };
  },
  async parseWebhook() {
    return null;
  },
  async refund() {
    if (!sandboxAllowed()) throw new Error('Sandbox payments are disabled in production.');
    return { providerRefundId: `sbx_rf_${crypto.randomBytes(6).toString('hex')}`, status: 'processed' };
  },
};

const PROVIDERS: Record<ProviderId, PaymentProvider> = { razorpay, cashfree, sandbox };

export function configuredProviderId(): ProviderId | null {
  const id = (process.env.PAYMENT_PROVIDER ?? '').toLowerCase();
  if (id === 'razorpay' || id === 'cashfree') return id;
  if (id === 'sandbox' && sandboxAllowed()) return 'sandbox';
  return null;
}

export function getProvider(id: string): PaymentProvider {
  const p = PROVIDERS[id as ProviderId];
  if (!p) throw new Error(`Unknown payment provider ${id}`);
  if (id === 'sandbox' && !sandboxAllowed()) throw new Error('Sandbox payments are disabled in production.');
  return p;
}

export function activeProvider(): PaymentProvider | null {
  const id = configuredProviderId();
  return id ? PROVIDERS[id] : null;
}
