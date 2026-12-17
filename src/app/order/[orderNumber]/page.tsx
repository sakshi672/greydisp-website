import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadOrderForViewer } from '@/lib/order-access';
import { one } from '@/lib/db';
import { getOrderEvents, getOrderItems } from '@/lib/orders';
import { formatINR } from '@/lib/money';
import { PAYMENT_LABEL } from '@/lib/order-status';
import { OrderTimeline, OrderTotals, ShipmentInfo, StatusBadge } from '@/components/orders/OrderParts';
import { ClearCartWhenPaid } from '@/components/checkout/ClearCartWhenPaid';
import { RefreshWhilePending } from '@/components/orders/RefreshWhilePending';
import { getSetting } from '@/lib/settings';

export const metadata = { title: 'Your order', robots: { index: false } };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ t?: string }> }) {
  const { orderNumber } = await params;
  const { t } = await searchParams;
  const order = await loadOrderForViewer(orderNumber, t);
  if (!order) notFound();
  const [items, events, biz] = await Promise.all([getOrderItems(order.id), getOrderEvents(order.id), getSetting('business')]);
  const paid = order.payment_status === 'paid';
  const qs = t ? `?t=${encodeURIComponent(t)}` : '';

  const emailed = await one(`select 1 from email_outbox where to_email = $1 and status = 'sent' and position($2 in subject) > 0 limit 1`, [order.email, order.order_number]).catch(() => null);
  let heading = 'Your GREYDISP journey begins.';
  let sub = `Thank you. Your order is confirmed. ${emailed ? `A confirmation has been sent to ${order.email}.` : `Keep your order number to track it. Updates will go to ${order.email}.`}`;
  if (order.payment_status === 'pending') { heading = 'Your payment is being confirmed.'; sub = 'This can take a few moments. This page will update automatically.'; }
  else if (order.status === 'pending_payment') { heading = 'Awaiting payment.'; sub = 'We have not received a payment for this order yet.'; }
  else if (order.status === 'payment_failed') { heading = 'Payment was not successful.'; sub = 'Your payment did not go through. If your account was debited, your bank will reverse it automatically. You can try again from your bag.'; }
  else if (order.status === 'abandoned') { heading = 'Payment was not completed.'; sub = 'The payment window was closed. Your bag is still saved if you want to try again.'; }
  else if (order.status === 'cancelled') { heading = 'This order was cancelled.'; sub = ''; }
  else if (order.payment_status === 'refund_pending') { heading = 'A refund is in progress.'; sub = 'It will reach your original payment method once processed by the payment provider.'; }
  else if (order.status === 'refunded') { heading = 'This order has been refunded.'; sub = ''; }
  else if (paid && order.status !== 'payment_confirmed') { heading = 'Your order'; sub = ''; }
  const celebrate = paid && order.status === 'payment_confirmed';

  return (
    <div className="min-h-screen bg-paper pb-24 pt-28">
      <ClearCartWhenPaid paid={paid} />
      <RefreshWhilePending pending={order.payment_status === 'pending' || order.status === 'pending_payment'} />
      <div className="container-gd grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          {celebrate && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/brand/mark.png" alt="" aria-hidden width={56} height={51} className="mb-8 h-12 w-auto animate-[gd-mark_2.4s_cubic-bezier(0.22,1,0.36,1)_both]" />
          )}
          <p className="eyebrow">Order {order.order_number}</p>
          <h1 className="mt-3 font-display text-3xl font-medium tracking-tight sm:text-4xl">{heading}</h1>
          {sub && <p className="lead mt-3">{sub}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <StatusBadge status={order.status} />
            <span className="text-charcoal/60">Payment: {PAYMENT_LABEL[order.payment_status] ?? order.payment_status}</span>
            <span className="text-charcoal/60">Total: {formatINR(order.total_paise)}</span>
          </div>
          {!paid && order.status !== 'pending_payment' && order.payment_status !== 'pending' && (
            <Link href="/checkout" className="btn-primary mt-8">Try again</Link>
          )}
          <div className="card mt-10 p-6 sm:p-8">
            <OrderTotals order={order} items={items} />
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div className="rounded-2xl bg-ivory p-5 text-sm">
              <p className="font-medium">Shipping to</p>
              <p className="mt-1 text-charcoal/70">
                {order.full_name}<br />
                {order.ship_house}, {order.ship_street}{order.ship_locality ? `, ${order.ship_locality}` : ''}<br />
                {order.ship_city}, {order.ship_state} {order.ship_pin}<br />
                {order.ship_country} · {order.phone}
              </p>
            </div>
            <ShipmentInfo order={order} />
          </div>
        </div>
        <aside className="space-y-6">
          <div className="card p-6">
            <h2 className="font-display text-lg font-medium">Progress</h2>
            <div className="mt-6"><OrderTimeline events={events} /></div>
          </div>
          {paid && order.invoice_number && (
            <Link href={`/order/${order.order_number}/invoice${qs}`} className="btn-ghost w-full">View invoice</Link>
          )}
          <Link href="/track" className="btn-ghost w-full">Track an order</Link>
          <div className="rounded-2xl bg-ivory p-5 text-sm">
            <p className="font-medium">Need help?</p>
            <p className="mt-1 text-charcoal/65">Quote order {order.order_number} when you get in touch.</p>
            <ul className="mt-3 space-y-1 text-charcoal/75">
              {biz.email && <li><a href={`mailto:${biz.email}`} className="underline decoration-stone underline-offset-4 hover:decoration-charcoal">{biz.email}</a></li>}
              {biz.phone && <li><a href={`tel:${biz.phone.replace(/\s+/g, '')}`} className="underline decoration-stone underline-offset-4 hover:decoration-charcoal">{biz.phone}</a></li>}
              {biz.support_hours && <li className="text-charcoal/55">{biz.support_hours}</li>}
              <li><Link href="/contact" className="underline decoration-stone underline-offset-4 hover:decoration-charcoal">Contact form</Link></li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
