import Link from 'next/link';
import { notFound } from 'next/navigation';
import { one, query } from '@/lib/db';
import { getOrderEvents, getOrderItems, type Order } from '@/lib/orders';
import { FULFILMENT_FLOW, STATUS_LABEL } from '@/lib/order-status';
import { formatINR } from '@/lib/money';
import { OrderTimeline, OrderTotals, StatusBadge, formatDateTime } from '@/components/orders/OrderParts';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { cancelOrderAction, clearAttentionAction, refundOrderAction, saveOrderNoteAction, setOrderStatusAction, shipmentAction } from '../../actions';

export const metadata = { title: 'Order' };

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await one<Order>(`select * from orders where id = $1`, [id]);
  if (!order) notFound();
  const [items, events, payments, refunds, emails, customer] = await Promise.all([
    getOrderItems(order.id),
    getOrderEvents(order.id),
    query<{ provider: string; provider_payment_id: string; status: string; amount_paise: number; created_at: string }>(
      `select provider, provider_payment_id, status, amount_paise, created_at from payments where order_id = $1 order by created_at`, [order.id]),
    query<{ provider_refund_id: string; amount_paise: number; status: string; restocked: boolean; created_at: string }>(
      `select provider_refund_id, amount_paise, status, restocked, created_at from refunds where order_id = $1 order by created_at`, [order.id]),
    query<{ subject: string; status: string; created_at: string }>(`select subject, status, created_at from email_outbox where to_email = $1 order by created_at desc limit 10`, [order.email]),
    order.user_id ? one<{ id: string; name: string; email: string }>(`select id, name, email from users where id = $1`, [order.user_id]) : null,
  ]);
  const paid = order.payment_status === 'paid';
  const curIdx = FULFILMENT_FLOW.indexOf(order.status as (typeof FULFILMENT_FLOW)[number]);

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="text-sm text-charcoal/60 hover:text-charcoal">← Orders</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-medium tracking-tight">{order.order_number}</h1>
        <StatusBadge status={order.status} />
        <StatusBadge status={order.payment_status} />
      </div>
      <p className="text-sm text-charcoal/60">Placed {formatDateTime(order.created_at)} · via {order.payment_provider}{order.provider_order_id ? ` (${order.provider_order_id})` : ''}{order.invoice_number ? ` · Invoice ${order.invoice_number}` : ''}</p>

      {order.needs_attention && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <span>⚠ {order.needs_attention}</span>
          <form action={clearAttentionAction}><input type="hidden" name="order_id" value={order.id} /><button className="btn-ghost btn-sm">Mark resolved</button></form>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <section className="card p-6"><OrderTotals order={order} items={items} /></section>

          <section className="card grid gap-6 p-6 sm:grid-cols-2">
            <div className="text-sm">
              <h2 className="font-medium">Customer</h2>
              <p className="mt-2">{order.full_name}</p>
              <p className="text-charcoal/65">{order.email}<br />{order.phone}</p>
              <p className="mt-2 text-xs text-charcoal/50">
                {customer ? <>Registered: <Link href={`/admin/customers/${customer.id}`} className="text-walnut hover:underline">{customer.email}</Link></> : 'Guest checkout'}
              </p>
            </div>
            <div className="text-sm">
              <h2 className="font-medium">Ship to</h2>
              <p className="mt-2 text-charcoal/70">{order.ship_house}, {order.ship_street}{order.ship_locality ? `, ${order.ship_locality}` : ''}<br />{order.ship_city}, {order.ship_state} {order.ship_pin}<br />{order.ship_country}</p>
            </div>
          </section>

          <section className="card p-6 text-sm">
            <h2 className="font-medium">Payments</h2>
            {payments.length === 0 ? <p className="mt-2 text-charcoal/55">No payment records.</p> : (
              <ul className="mt-3 divide-y divide-stone/70">
                {payments.map((p) => (
                  <li key={p.provider_payment_id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="font-mono text-xs">{p.provider} · {p.provider_payment_id}</span>
                    <span>{p.status} · {formatINR(p.amount_paise)} · {formatDateTime(p.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
            {refunds.length > 0 && (
              <>
                <h3 className="mt-5 font-medium">Refunds</h3>
                <ul className="mt-2 divide-y divide-stone/70">
                  {refunds.map((r) => (
                    <li key={r.provider_refund_id} className="flex flex-wrap justify-between gap-2 py-2">
                      <span className="font-mono text-xs">{r.provider_refund_id}</span>
                      <span>{r.status} · {formatINR(r.amount_paise)}{r.restocked ? ' · restocked' : ''} · {formatDateTime(r.created_at)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card p-6 text-sm">
            <h2 className="font-medium">Emails to this customer</h2>
            {emails.length === 0 ? <p className="mt-2 text-charcoal/55">None.</p> : (
              <ul className="mt-3 space-y-1">
                {emails.map((e, i) => <li key={i} className="flex justify-between gap-3"><span>{e.subject}</span><span className="text-charcoal/50">{e.status} · {formatDateTime(e.created_at)}</span></li>)}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-medium">Fulfilment</h2>
            {paid ? (
              <ActionForm action={setOrderStatusAction} className="mt-4 space-y-3">
                <input type="hidden" name="order_id" value={order.id} />
                <select name="status" defaultValue={FULFILMENT_FLOW[Math.min(FULFILMENT_FLOW.length - 1, curIdx + 1)] ?? 'processing'} className="field">
                  {FULFILMENT_FLOW.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
                <input name="note" placeholder="Note for the customer (optional)" className="field" />
                <SubmitButton>Update status</SubmitButton>
              </ActionForm>
            ) : <p className="mt-2 text-sm text-charcoal/55">Fulfilment opens once payment is confirmed.</p>}
          </section>

          <section className="card p-6">
            <h2 className="font-medium">Shipment</h2>
            <ActionForm action={shipmentAction} className="mt-4 space-y-3">
              <input type="hidden" name="order_id" value={order.id} />
              <input name="carrier" defaultValue={order.carrier ?? ''} placeholder="Carrier" className="field" />
              <input name="tracking_number" defaultValue={order.tracking_number ?? ''} placeholder="Tracking number" className="field" />
              <input name="tracking_url" defaultValue={order.tracking_url ?? ''} placeholder="https://tracking link" className="field" />
              <SubmitButton>Save shipment</SubmitButton>
            </ActionForm>
          </section>

          <section className="card p-6">
            <h2 className="font-medium">Timeline</h2>
            <div className="mt-5"><OrderTimeline events={events} /></div>
          </section>

          <section className="card p-6">
            <h2 className="font-medium">Internal note</h2>
            <ActionForm action={saveOrderNoteAction} className="mt-4 space-y-3">
              <input type="hidden" name="order_id" value={order.id} />
              <textarea name="note" defaultValue={order.admin_note ?? ''} rows={3} className="field" />
              <SubmitButton>Save note</SubmitButton>
            </ActionForm>
          </section>

          <section className="card p-6 ring-red-200">
            <h2 className="font-medium text-red-800">Cancellation & refund</h2>
            {paid ? (
              <ActionForm action={refundOrderAction} className="mt-4 space-y-3 text-sm">
                <input type="hidden" name="order_id" value={order.id} />
                <label className="flex items-center gap-2"><input type="checkbox" name="restock" defaultChecked className="rounded border-stone text-walnut" /> Return items to stock</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="confirm" className="rounded border-stone text-walnut" /> Refund {formatINR(order.total_paise)} to the customer via {order.payment_provider}</label>
                <SubmitButton className="btn btn-sm bg-red-700 text-white hover:bg-red-800" pendingText="Refunding…">Issue full refund</SubmitButton>
              </ActionForm>
            ) : order.status === 'cancelled' || order.payment_status === 'refunded' || order.payment_status === 'refund_pending' ? (
              <p className="mt-2 text-sm text-charcoal/55">Nothing to do.</p>
            ) : (
              <ActionForm action={cancelOrderAction} className="mt-4 space-y-3">
                <input type="hidden" name="order_id" value={order.id} />
                <input name="reason" placeholder="Reason (optional)" className="field" />
                <SubmitButton className="btn btn-sm bg-red-700 text-white hover:bg-red-800">Cancel unpaid order</SubmitButton>
              </ActionForm>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
