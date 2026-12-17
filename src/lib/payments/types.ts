export type ProviderId = 'razorpay' | 'cashfree' | 'sandbox';

export interface OrderForPayment {
  id: string;
  order_number: string;
  access_token: string;
  total_paise: number;
  full_name: string;
  email: string;
  phone: string;
  provider_order_id: string | null;
}

export type ClientPaymentInit =
  | {
      kind: 'razorpay';
      keyId: string;
      providerOrderId: string;
      amountPaise: number;
      currency: 'INR';
      prefill: { name: string; email: string; contact: string };
    }
  | { kind: 'cashfree'; mode: 'sandbox' | 'production'; paymentSessionId: string }
  | { kind: 'sandbox'; url: string };

export type PaymentOutcome = 'paid' | 'failed' | 'pending' | 'cancelled';

export interface VerifiedPayment {
  outcome: PaymentOutcome;
  providerPaymentId?: string;
  amountPaise?: number;
  raw?: unknown;
}

export interface WebhookEvent extends VerifiedPayment {
  providerOrderId: string;
}

export interface PaymentProvider {
  id: ProviderId;
  /** Creates the gateway-side order. Runs only on the server; secrets never leave it. */
  createPayment(order: OrderForPayment, returnUrl: string): Promise<{ providerOrderId: string; init: ClientPaymentInit }>;
  /** Verifies a client return (signature and/or server-to-server status lookup). */
  verifyReturn(order: OrderForPayment, params: Record<string, string>): Promise<VerifiedPayment>;
  /** Verifies the webhook signature against the raw body; returns null for events we ignore. Throws on a bad signature. */
  parseWebhook(rawBody: string, headers: Headers): Promise<WebhookEvent | null>;
  refund(order: OrderForPayment, providerPaymentId: string, amountPaise: number): Promise<{ providerRefundId: string; status: 'processed' | 'pending'; raw?: unknown }>;
}
