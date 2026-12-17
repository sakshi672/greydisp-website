import Link from 'next/link';
import type { Order } from '@/lib/orders';
import { formatINR } from '@/lib/money';
import { StatusBadge, formatDateTime } from '@/components/orders/OrderParts';
export function OrdersTable({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return <p className="mt-4 text-sm text-charcoal/55">No orders yet.</p>;
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="text-left text-xs text-charcoal/50">
            <th className="py-2 font-medium">Order</th>
            <th className="py-2 font-medium">Customer</th>
            <th className="py-2 font-medium">Date</th>
            <th className="py-2 font-medium">Status</th>
            <th className="py-2 font-medium">Payment</th>
            <th className="py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone/70">
          {orders.map((o) => (
            <tr key={o.id} className="hover:bg-ivory/50">
              <td className="py-3"><Link href={`/admin/orders/${o.id}`} className="font-medium text-walnut hover:underline">{o.order_number}</Link>{o.needs_attention && <span className="ml-2 text-amber-700" title={o.needs_attention}>⚠</span>}</td>
              <td className="py-3">{o.full_name}<br /><span className="text-xs text-charcoal/50">{o.email}</span></td>
              <td className="py-3 text-charcoal/70">{formatDateTime(o.created_at)}</td>
              <td className="py-3"><StatusBadge status={o.status} /></td>
              <td className="py-3"><StatusBadge status={o.payment_status} /></td>
              <td className="py-3 text-right tabular-nums">{formatINR(o.total_paise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
