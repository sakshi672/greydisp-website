'use server';
import { one } from '@/lib/db';
import { getOrderEvents, type Order, type OrderEvent } from '@/lib/orders';
import { rateLimit } from '@/lib/rate-limit';

export interface TrackResult {
  error?: string;
  order?: {
    number: string;
    status: string;
    paymentStatus: string;
    placedAt: string;
    carrier: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
    city: string;
  };
  events?: OrderEvent[];
}

export async function trackAction(_: TrackResult | undefined, fd: FormData): Promise<TrackResult> {
  if (!(await rateLimit('track', 20))) return { error: 'Too many lookups. Please try again in a few minutes.' };
  const num = String(fd.get('order') ?? '').trim().toUpperCase();
  const contact = String(fd.get('contact') ?? '').trim().toLowerCase();
  if (!num || !contact) return { error: 'Enter your order number and the email or phone used at checkout.' };
  const phoneDigits = contact.replace(/\D/g, '').slice(-10);
  const o = await one<Order>(`select * from orders where order_number = $1`, [num]);
  const matches = o && (o.email === contact || (phoneDigits.length === 10 && o.phone.replace(/\D/g, '').slice(-10) === phoneDigits));
  if (!o || !matches) return { error: 'We could not find an order with those details.' };
  return {
    order: {
      number: o.order_number,
      status: o.status,
      paymentStatus: o.payment_status,
      placedAt: o.created_at,
      carrier: o.carrier,
      trackingNumber: o.tracking_number,
      trackingUrl: o.tracking_url,
      city: o.ship_city,
    },
    events: (await getOrderEvents(o.id)).map((e) => ({ ...e, created_at: new Date(e.created_at).toISOString() })),
  };
}
