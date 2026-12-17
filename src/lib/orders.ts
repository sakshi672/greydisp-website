import 'server-only';
import crypto from 'node:crypto';
import { one, query, tx, type Queryable } from './db';
import { buildQuote, type CartLineInput } from './pricing';
import { getSetting } from './settings';
import { activeProvider, getProvider } from './payments';
import type { ClientPaymentInit, OrderForPayment, VerifiedPayment } from './payments/types';
import { sendEmail, siteUrl } from './email';
import { formatINR } from './money';
import { STATUS_LABEL, FULFILMENT_FLOW } from './order-status';

export interface Order {
  id: string;
  order_number: string;
  access_token: string;
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  ship_house: string;
  ship_street: string;
  ship_locality: string;
  ship_city: string;
  ship_state: string;
  ship_pin: string;
  ship_country: string;
  subtotal_paise: number;
  shipping_paise: number;
  gst_rate_bps: number;
  gst_on_shipping: boolean;
  gst_paise: number;
  cgst_paise: number;
  sgst_paise: number;
  igst_paise: number;
  total_paise: number;
  status: string;
  payment_status: string;
  payment_provider: string;
  provider_order_id: string | null;
  needs_attention: string | null;
  invoice_number: string | null;
  carrier: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  admin_note: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface OrderItem {
  product_id: string;
  name: string;
  unit_price_paise: number;
  quantity: number;
  line_total_paise: number;
}
export interface OrderEvent {
  status: string;
  note: string | null;
  created_at: string;
}

export class CheckoutError extends Error {
  constructor(public problems: string[]) {
    super(problems.join(' '));
  }
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function orderNumber() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  let r = '';
  const bytes = crypto.randomBytes(5);
  for (const b of bytes) r += ALPHABET[b % ALPHABET.length];
  return `GD${ymd}-${r}`;
}

function financialYear(d = new Date()) {
  const y = d.getFullYear();
  const start = d.getMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export interface CreateOrderInput {
  items: CartLineInput[];
  customer: { fullName: string; email: string; phone: string };
  address: { house: string; street: string; locality: string; city: string; state: string; pin: string; country: string };
}

export async function createOrder(input: CreateOrderInput, userId: string | null): Promise<{ order: Order; init: ClientPaymentInit }> {
  const provider = activeProvider();
  if (!provider) throw new CheckoutError(['Online payments are not configured yet. Please check back soon.']);
  const { reservation_minutes } = await getSetting('checkout');

  const order = await tx(async (q) => {
    const ids = [...new Set(input.items.map((i) => i.productId))];
    // Lock product rows so concurrent checkouts serialise on stock.
    await q.query(`select id from products where id = any($1::text[]) for update`, [ids]);
    const quote = await buildQuote(input.items, { state: input.address.state, pin: input.address.pin }, q);
    if (!quote.canCheckout || quote.totalPaise == null || quote.shipping.paise == null || quote.gst.paise == null) {
      throw new CheckoutError(quote.problems.length ? quote.problems : ['Your bag could not be checked out.']);
    }
    let created: Order | undefined;
    for (let attempt = 0; attempt < 5 && !created; attempt++) {
      const rows = await q.query<Order>(
        `insert into orders (order_number, access_token, user_id, full_name, email, phone,
           ship_house, ship_street, ship_locality, ship_city, ship_state, ship_pin, ship_country,
           subtotal_paise, shipping_paise, gst_rate_bps, gst_on_shipping, gst_paise, cgst_paise, sgst_paise, igst_paise,
           total_paise, payment_provider)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
         on conflict (order_number) do nothing returning *`,
        [
          orderNumber(), crypto.randomBytes(18).toString('base64url'), userId,
          input.customer.fullName, input.customer.email.toLowerCase(), input.customer.phone,
          input.address.house, input.address.street, input.address.locality, input.address.city,
          input.address.state, input.address.pin, input.address.country,
          quote.subtotalPaise, quote.shipping.paise, quote.gst.rateBps, quote.gst.onShipping, quote.gst.paise,
          quote.gst.cgst, quote.gst.sgst, quote.gst.igst, quote.totalPaise, provider.id,
        ],
      );
      created = rows[0];
    }
    if (!created) throw new Error('Could not allocate order number');
    for (const l of quote.lines) {
      await q.query(
        `insert into order_items (order_id, product_id, name, unit_price_paise, quantity, line_total_paise) values ($1,$2,$3,$4,$5,$6)`,
        [created.id, l.productId, l.name, l.unitPricePaise, l.quantity, l.lineTotalPaise],
      );
      await q.query(
        `insert into reservations (order_id, product_id, quantity, expires_at) values ($1, $2, $3, now() + ($4 || ' minutes')::interval)`,
        [created.id, l.productId, l.quantity, String(reservation_minutes)],
      );
    }
    await addEvent(q, created.id, 'order_placed');
    return created;
  });

  try {
    const returnUrl = `${siteUrl()}/checkout/return?order=${order.order_number}&t=${order.access_token}`;
    const { providerOrderId, init } = await provider.createPayment(order as OrderForPayment, returnUrl);
    await query(`update orders set provider_order_id = $2, updated_at = now() where id = $1`, [order.id, providerOrderId]);
    return { order: { ...order, provider_order_id: providerOrderId }, init };
  } catch (e) {
    await tx(async (q) => {
      await releaseReservations(q, order.id);
      await q.query(`update orders set status = 'payment_failed', payment_status = 'failed', needs_attention = $2, updated_at = now() where id = $1`, [
        order.id, `Gateway order creation failed: ${String(e).slice(0, 300)}`,
      ]);
    });
    console.error('[payments] createPayment failed', e);
    throw new CheckoutError(['We could not start the payment. Please try again in a moment.']);
  }
}

async function addEvent(q: Queryable, orderId: string, status: string, note?: string | null) {
  await q.query(`insert into order_events (order_id, status, note) values ($1, $2, $3)`, [orderId, status, note ?? null]);
}
async function releaseReservations(q: Queryable, orderId: string) {
  await q.query(`update reservations set state = 'released' where order_id = $1 and state = 'active'`, [orderId]);
}

export async function getOrderByNumber(num: string): Promise<Order | null> {
  return one<Order>(`select * from orders where order_number = $1`, [num]);
}
export async function getOrderItems(orderId: string) {
  return query<OrderItem>(`select product_id, name, unit_price_paise, quantity, line_total_paise from order_items where order_id = $1`, [orderId]);
}
export async function getOrderEvents(orderId: string) {
  return query<OrderEvent>(`select status, note, created_at from order_events where order_id = $1 order by created_at`, [orderId]);
}

/** Single entry point for every verified gateway result (client return, webhook, sandbox). Idempotent. */
export async function applyPaymentResult(order: Order, providerId: string, v: VerifiedPayment) {
  if (v.outcome === 'paid' && v.providerPaymentId && v.amountPaise != null) {
    return confirmPaid(order.id, providerId, v.providerPaymentId, v.amountPaise, v.raw);
  }
  if (v.outcome === 'failed' || v.outcome === 'cancelled') {
    await tx(async (q) => {
      const cur = (await q.query<Order>(`select * from orders where id = $1 for update`, [order.id]))[0];
      if (!cur || cur.status !== 'pending_payment') return;
      const status = v.outcome === 'failed' ? 'payment_failed' : 'abandoned';
      await q.query(`update orders set status = $2, payment_status = $3, updated_at = now() where id = $1`, [
        order.id, status, v.outcome === 'failed' ? 'failed' : 'unpaid',
      ]);
      await releaseReservations(q, order.id);
      await addEvent(q, order.id, status);
      if (v.providerPaymentId) {
        await q.query(
          `insert into payments (order_id, provider, provider_payment_id, status, amount_paise, raw) values ($1,$2,$3,$4,$5,$6::jsonb)
           on conflict (provider, provider_payment_id) do nothing`,
          [order.id, providerId, v.providerPaymentId, v.outcome, v.amountPaise ?? 0, JSON.stringify(v.raw ?? null)],
        );
      }
    });
    return;
  }
  if (v.outcome === 'pending') {
    await query(`update orders set payment_status = 'pending', updated_at = now() where id = $1 and payment_status = 'unpaid'`, [order.id]);
  }
}

async function confirmPaid(orderId: string, providerId: string, paymentId: string, amountPaise: number, raw: unknown) {
  let justConfirmed: Order | null = null;
  await tx(async (q) => {
    const inserted = await q.query(
      `insert into payments (order_id, provider, provider_payment_id, status, amount_paise, raw) values ($1,$2,$3,'captured',$4,$5::jsonb)
       on conflict (provider, provider_payment_id) do nothing returning id`,
      [orderId, providerId, paymentId, amountPaise, JSON.stringify(raw ?? null)],
    );
    if (inserted.length === 0) return; // already processed: duplicate callback/webhook
    const order = (await q.query<Order>(`select * from orders where id = $1 for update`, [orderId]))[0];
    if (!order) return;
    if (order.payment_status === 'paid') {
      await q.query(`update orders set needs_attention = $2, updated_at = now() where id = $1`, [
        orderId, `A second successful payment (${paymentId}) was received for this order. Refund it from the gateway dashboard.`,
      ]);
      return;
    }
    if (amountPaise !== order.total_paise) {
      await q.query(`update orders set needs_attention = $2, payment_status = 'pending', updated_at = now() where id = $1`, [
        orderId, `Paid amount ${amountPaise} paise does not match order total ${order.total_paise} paise. Not confirmed.`,
      ]);
      return;
    }
    const items = await q.query<OrderItem>(`select product_id, quantity from order_items where order_id = $1`, [orderId]);
    const problems: string[] = [];
    for (const it of items) {
      const upd = await q.query<{ stock: number }>(
        `update products set stock = stock - $2, updated_at = now() where id = $1 and stock >= $2 returning stock`,
        [it.product_id, it.quantity],
      );
      if (upd[0]) {
        await q.query(`insert into inventory_log (product_id, delta, stock_after, reason) values ($1, $2, $3, $4)`, [
          it.product_id, -it.quantity, upd[0].stock, `order:${order.order_number}`,
        ]);
      } else problems.push(`Insufficient stock for ${it.product_id} at payment time — restock or refund.`);
    }
    await q.query(`update reservations set state = 'converted' where order_id = $1`, [orderId]);
    const seq = (await q.query<{ n: string }>(`select nextval('invoice_seq')::text as n`))[0].n;
    const invoice = `GD/${financialYear()}/${seq.padStart(5, '0')}`;
    const rows = await q.query<Order>(
      `update orders set status = 'payment_confirmed', payment_status = 'paid', paid_at = now(), invoice_number = $2,
         needs_attention = $3, updated_at = now() where id = $1 returning *`,
      [orderId, invoice, problems.length ? problems.join(' ') : null],
    );
    await addEvent(q, orderId, 'payment_confirmed');
    justConfirmed = rows[0];
  });
  if (justConfirmed) await sendConfirmationEmail(justConfirmed);
}

async function sendConfirmationEmail(order: Order) {
  const items = await getOrderItems(order.id);
  const lines = items.map((i) => `  ${i.name} × ${i.quantity} — ${formatINR(i.line_total_paise)}`).join('\n');
  const body = `Hello ${order.full_name},

Thank you for your order. Your payment has been confirmed.

Order: ${order.order_number}
${lines}

Subtotal: ${formatINR(order.subtotal_paise)}
Shipping: ${formatINR(order.shipping_paise)}
GST: ${formatINR(order.gst_paise)}
Total paid: ${formatINR(order.total_paise)}

View your order: ${siteUrl()}/order/${order.order_number}?t=${order.access_token}
Track your order: ${siteUrl()}/track

— GREYDISP
Technology, thoughtfully displayed.`;
  await sendEmail(order.email, `Your Greydisp order ${order.order_number} is confirmed`, body);
}

/* ------------------------------- Admin operations ------------------------------- */

export async function adminSetStatus(orderId: string, status: string, note: string | null) {
  if (!(FULFILMENT_FLOW as readonly string[]).includes(status)) throw new Error('Invalid status');
  let notify: Order | null = null;
  await tx(async (q) => {
    const o = (await q.query<Order>(`select * from orders where id = $1 for update`, [orderId]))[0];
    if (!o) throw new Error('Order not found');
    if (o.payment_status !== 'paid') throw new Error('Only paid orders can move through fulfilment.');
    if (o.status === status) return;
    const rows = await q.query<Order>(`update orders set status = $2, updated_at = now() where id = $1 returning *`, [orderId, status]);
    await addEvent(q, orderId, status, note);
    notify = rows[0];
  });
  const n = notify as Order | null;
  if (n) {
    await sendEmail(
      n.email,
      `Order ${n.order_number}: ${STATUS_LABEL[status]}`,
      `Hello ${n.full_name},\n\nYour order ${n.order_number} is now: ${STATUS_LABEL[status]}.${note ? `\n\n${note}` : ''}${
        n.tracking_number ? `\n\nCarrier: ${n.carrier ?? ''}\nTracking number: ${n.tracking_number}${n.tracking_url ? `\n${n.tracking_url}` : ''}` : ''
      }\n\nTrack: ${siteUrl()}/track\n\n— GREYDISP`,
    );
  }
}

export async function adminUpdateShipment(orderId: string, data: { carrier: string; tracking_number: string; tracking_url: string }) {
  await tx(async (q) => {
    await q.query(`update orders set carrier = $2, tracking_number = $3, tracking_url = $4, updated_at = now() where id = $1`, [
      orderId, data.carrier || null, data.tracking_number || null, data.tracking_url || null,
    ]);
    await addEvent(q, orderId, 'shipment_updated', [data.carrier, data.tracking_number].filter(Boolean).join(' · ') || null);
  });
}

export async function adminCancel(orderId: string, reason: string) {
  await tx(async (q) => {
    const o = (await q.query<Order>(`select * from orders where id = $1 for update`, [orderId]))[0];
    if (!o) throw new Error('Order not found');
    if (o.payment_status === 'paid' || o.payment_status === 'refund_pending') throw new Error('This order is paid. Issue a refund instead.');
    if (o.status === 'cancelled') return;
    await q.query(`update orders set status = 'cancelled', updated_at = now(), admin_note = $2 where id = $1`, [orderId, reason || null]);
    await releaseReservations(q, orderId);
    await addEvent(q, orderId, 'cancelled', reason || null);
  });
}

export async function adminRefund(orderId: string, restock: boolean, actorId: string) {
  const o = await one<Order>(`select * from orders where id = $1`, [orderId]);
  if (!o) throw new Error('Order not found');
  if (o.payment_status !== 'paid') throw new Error('Only paid orders can be refunded.');
  const pay = await one<{ provider_payment_id: string }>(
    `select provider_payment_id from payments where order_id = $1 and status = 'captured' order by created_at limit 1`,
    [orderId],
  );
  if (!pay) throw new Error('No captured payment found for this order.');
  const provider = getProvider(o.payment_provider);
  const r = await provider.refund(o as OrderForPayment, pay.provider_payment_id, o.total_paise);
  await tx(async (q) => {
    let restocked = false;
    if (restock) {
      const items = await q.query<OrderItem>(`select product_id, quantity from order_items where order_id = $1`, [orderId]);
      const deducted = await q.query(`select 1 from inventory_log where reason = $1 limit 1`, [`order:${o.order_number}`]);
      if (deducted.length) {
        for (const it of items) {
          const up = await q.query<{ stock: number }>(`update products set stock = stock + $2, updated_at = now() where id = $1 returning stock`, [it.product_id, it.quantity]);
          await q.query(`insert into inventory_log (product_id, delta, stock_after, reason, actor_id) values ($1,$2,$3,$4,$5)`, [
            it.product_id, it.quantity, up[0].stock, `refund:${o.order_number}`, actorId,
          ]);
        }
        restocked = true;
      }
    }
    await q.query(
      `insert into refunds (order_id, provider, provider_refund_id, amount_paise, status, restocked, raw) values ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [orderId, o.payment_provider, r.providerRefundId, o.total_paise, r.status, restocked, JSON.stringify(r.raw ?? null)],
    );
    const processed = r.status === 'processed';
    await q.query(`update orders set status = $2, payment_status = $3, updated_at = now() where id = $1`, [
      orderId, processed ? 'refunded' : o.status, processed ? 'refunded' : 'refund_pending',
    ]);
    await addEvent(q, orderId, processed ? 'refunded' : 'refund_initiated');
  });
  await sendEmail(o.email, `Refund for order ${o.order_number}`, `Hello ${o.full_name},\n\nA refund of ${formatINR(o.total_paise)} for order ${o.order_number} has been ${r.status === 'processed' ? 'processed' : 'initiated'} to your original payment method.\n\n— GREYDISP`);
}
