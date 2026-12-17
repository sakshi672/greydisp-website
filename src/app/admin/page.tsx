import Link from 'next/link';
import { query } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { getProduct, reservedQuantity } from '@/lib/products';
import { configuredProviderId } from '@/lib/payments';
import { PRODUCT_ID } from '@/lib/seed';
import { formatINR, formatRate } from '@/lib/money';
import type { Order } from '@/lib/orders';
import { SalesChart } from './SalesChart';
import { OrdersTable } from './OrdersTable';

export const metadata = { title: 'Dashboard' };

export default async function AdminDashboard() {
  const [tax, shipping, product, reserved, kpi, daily, recent, attention] = await Promise.all([
    getSetting('tax'),
    getSetting('shipping'),
    getProduct(PRODUCT_ID),
    reservedQuantity(PRODUCT_ID),
    query<{ orders: number; revenue: string; units: number }>(
      `select count(*)::int as orders, coalesce(sum(o.total_paise), 0)::text as revenue,
              coalesce((select sum(quantity) from order_items i join orders x on x.id = i.order_id where x.payment_status = 'paid'), 0)::int as units
       from orders o where o.payment_status = 'paid'`,
    ),
    query<{ day: string; revenue: string; orders: number }>(
      `select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(sum(o.total_paise), 0)::text as revenue, count(o.id)::int as orders
       from generate_series((now() at time zone 'Asia/Kolkata')::date - 29, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') as d(day)
       left join orders o on (o.paid_at at time zone 'Asia/Kolkata')::date = d.day::date and o.payment_status = 'paid'
       group by d.day order by d.day`,
    ),
    query<Order>(`select * from orders order by created_at desc limit 8`),
    query<{ n: number }>(`select count(*)::int as n from orders where needs_attention is not null`),
  ]);
  const provider = configuredProviderId();
  const k = kpi[0];
  const available = product ? Math.max(0, product.stock - reserved) : 0;

  const checklist = [
    { done: tax.gst_rate_bps != null, label: 'GST rate', detail: tax.gst_rate_bps != null ? formatRate(tax.gst_rate_bps) : 'Not set — checkout is blocked', href: '/admin/settings' },
    { done: shipping.mode != null, label: 'Shipping', detail: shipping.mode ?? 'Not set — checkout is blocked', href: '/admin/settings' },
    { done: (product?.stock ?? 0) > 0, label: 'Stock', detail: `${product?.stock ?? 0} units`, href: '/admin/inventory' },
    { done: provider === 'razorpay' || provider === 'cashfree', label: 'Payment gateway', detail: provider ?? 'Not configured (PAYMENT_PROVIDER)', href: '/admin/settings' },
    { done: !!tax.gstin, label: 'GSTIN for invoices', detail: tax.gstin ?? 'Not set', href: '/admin/settings' },
  ];

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-medium tracking-tight">Dashboard</h1>

      {attention[0].n > 0 && (
        <Link href="/admin/orders?filter=attention" className="block rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          {attention[0].n} order{attention[0].n > 1 ? 's need' : ' needs'} attention →
        </Link>
      )}

      {checklist.some((c) => !c.done) && (
        <section className="card p-6">
          <h2 className="font-medium">Store setup</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex items-start gap-3 rounded-xl p-3 text-sm hover:bg-ivory">
                  <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${c.done ? 'bg-emerald-600 text-white' : 'bg-stone text-charcoal/60'}`}>{c.done ? '✓' : '!'}</span>
                  <span><span className="font-medium">{c.label}</span><br /><span className="text-charcoal/55">{c.detail}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Paid orders', String(k.orders)],
          ['Revenue (incl. GST & shipping)', formatINR(Number(k.revenue))],
          ['Units sold', String(k.units)],
          ['Available stock', `${available}${reserved ? ` (+${reserved} held in checkout)` : ''}`],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <p className="text-xs text-charcoal/55">{label}</p>
            <p className="mt-2 font-display text-2xl font-medium tabular-nums">{value}</p>
          </div>
        ))}
      </section>

      <section className="card p-6">
        <h2 className="font-medium">Sales — last 30 days</h2>
        <SalesChart data={daily.map((d) => ({ day: d.day, revenue: Number(d.revenue), orders: d.orders }))} />
      </section>

      <section className="card p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm text-walnut hover:underline">All orders →</Link>
        </div>
        <OrdersTable orders={recent} />
      </section>
    </div>
  );
}
