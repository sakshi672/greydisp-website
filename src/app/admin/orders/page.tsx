import Link from 'next/link';
import { query } from '@/lib/db';
import type { Order } from '@/lib/orders';
import { OrdersTable } from '../OrdersTable';

export const metadata = { title: 'Orders' };

const FILTERS: [string, string][] = [
  ['all', 'All'],
  ['attention', 'Needs attention'],
  ['to_fulfil', 'To fulfil'],
  ['shipped', 'In transit'],
  ['delivered', 'Delivered'],
  ['unpaid', 'Unpaid / failed'],
  ['refunded', 'Refunded / cancelled'],
];

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  const { filter = 'all', q = '' } = await searchParams;
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter === 'attention') where.push('needs_attention is not null');
  if (filter === 'to_fulfil') where.push(`status in ('payment_confirmed','processing')`);
  if (filter === 'shipped') where.push(`status in ('shipped','out_for_delivery')`);
  if (filter === 'delivered') where.push(`status = 'delivered'`);
  if (filter === 'unpaid') where.push(`payment_status in ('unpaid','pending','failed')`);
  if (filter === 'refunded') where.push(`status in ('refunded','cancelled') or payment_status in ('refunded','refund_pending')`);
  if (q.trim()) {
    params.push(`%${q.trim().toLowerCase()}%`);
    where.push(`(lower(order_number) like $${params.length} or lower(email) like $${params.length} or lower(full_name) like $${params.length} or phone like $${params.length})`);
  }
  const orders = await query<Order>(`select * from orders ${where.length ? `where ${where.map((w) => `(${w})`).join(' and ')}` : ''} order by created_at desc limit 200`, params);
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Orders</h1>
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(([k, l]) => (
          <Link key={k} href={`/admin/orders?filter=${k}${q ? `&q=${encodeURIComponent(q)}` : ''}`} className={`chip ${filter === k ? 'chip-active' : 'bg-paper'}`}>{l}</Link>
        ))}
        <form className="ml-auto">
          <input type="hidden" name="filter" value={filter} />
          <input name="q" defaultValue={q} placeholder="Search order, name, email, phone" className="field w-72 py-2" />
        </form>
      </div>
      <section className="card p-6"><OrdersTable orders={orders} /></section>
    </div>
  );
}
