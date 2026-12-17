import type { Order, OrderEvent, OrderItem } from '@/lib/orders';
import { formatINR, formatRate } from '@/lib/money';
import { PAYMENT_LABEL, STATUS_LABEL } from '@/lib/order-status';
import { DeviceThumb } from '../ui/DeviceThumb';

const dt = (s: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(s));

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === 'delivered' || status === 'payment_confirmed' || status === 'paid' ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
    : status === 'payment_failed' || status === 'failed' || status === 'cancelled' ? 'bg-red-50 text-red-800 ring-red-200'
    : status === 'refunded' || status === 'abandoned' ? 'bg-stone/40 text-charcoal/70 ring-stone'
    : 'bg-amber-50 text-amber-900 ring-amber-200';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${tone}`}>{STATUS_LABEL[status] ?? PAYMENT_LABEL[status] ?? status}</span>;
}

/** Timeline built only from events that actually happened (order_events table). */
export function OrderTimeline({ events }: { events: OrderEvent[] }) {
  return (
    <ol className="relative space-y-6 border-l border-stone pl-6">
      {events.map((e, i) => (
        <li key={i} className="relative">
          <span className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full ring-4 ring-paper ${i === events.length - 1 ? 'bg-walnut' : 'bg-charcoal/40'}`} />
          <p className="text-sm font-medium">{STATUS_LABEL[e.status] ?? e.status}</p>
          <p className="text-xs text-charcoal/55">{dt(e.created_at)}</p>
          {e.note && <p className="mt-1 text-sm text-charcoal/70">{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export function OrderTotals({ order, items }: { order: Order; items: OrderItem[] }) {
  const half = order.gst_rate_bps / 2;
  return (
    <div>
      <ul className="space-y-4">
        {items.map((i) => (
          <li key={i.product_id} className="flex items-center gap-4">
            <div className="grid h-16 w-20 place-items-center rounded-xl bg-ivory"><DeviceThumb className="h-10 w-14" /></div>
            <div className="flex-1 text-sm">
              <p className="font-medium">{i.name}</p>
              <p className="text-charcoal/55">Qty {i.quantity} · {formatINR(i.unit_price_paise)} each</p>
            </div>
            <span className="text-sm tabular-nums">{formatINR(i.line_total_paise)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-6 space-y-2 border-t border-stone pt-5 text-sm text-charcoal/75">
        <div className="flex justify-between"><dt>Subtotal (excl. GST)</dt><dd className="tabular-nums">{formatINR(order.subtotal_paise)}</dd></div>
        <div className="flex justify-between"><dt>Shipping</dt><dd className="tabular-nums">{order.shipping_paise === 0 ? 'Free' : formatINR(order.shipping_paise)}</dd></div>
        {order.igst_paise > 0 && <div className="flex justify-between"><dt>IGST ({formatRate(order.gst_rate_bps)})</dt><dd className="tabular-nums">{formatINR(order.igst_paise)}</dd></div>}
        {order.cgst_paise > 0 && <div className="flex justify-between"><dt>CGST ({formatRate(half)})</dt><dd className="tabular-nums">{formatINR(order.cgst_paise)}</dd></div>}
        {order.sgst_paise > 0 && <div className="flex justify-between"><dt>SGST ({formatRate(half)})</dt><dd className="tabular-nums">{formatINR(order.sgst_paise)}</dd></div>}
        {order.gst_paise === 0 && <div className="flex justify-between"><dt>GST ({formatRate(order.gst_rate_bps)})</dt><dd className="tabular-nums">{formatINR(0)}</dd></div>}
        <div className="flex justify-between border-t border-stone pt-3 text-base font-semibold text-charcoal"><dt>Total</dt><dd className="tabular-nums">{formatINR(order.total_paise)}</dd></div>
      </dl>
    </div>
  );
}

export function ShipmentInfo({ order }: { order: Order }) {
  if (!order.tracking_number && !order.carrier) return null;
  return (
    <div className="rounded-2xl bg-ivory p-5 text-sm">
      <p className="font-medium">Shipment</p>
      {order.carrier && <p className="mt-1 text-charcoal/70">Carrier: {order.carrier}</p>}
      {order.tracking_number && <p className="text-charcoal/70">Tracking number: {order.tracking_number}</p>}
      {order.tracking_url && /^https?:\/\//.test(order.tracking_url) && (
        <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-walnut underline-offset-4 hover:underline">
          Track with carrier →
        </a>
      )}
    </div>
  );
}

export { dt as formatDateTime };
