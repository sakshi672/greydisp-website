import Link from 'next/link';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import { formatDateTime } from '@/components/orders/OrderParts';

export const metadata = { title: 'Customers' };

export default async function AdminCustomers() {
  const rows = await query<{ id: string; name: string; email: string; phone: string | null; role: string; created_at: string; orders: number; spent: string }>(
    `select u.id, u.name, u.email, u.phone, u.role, u.created_at,
            count(o.id) filter (where o.payment_status = 'paid')::int as orders,
            coalesce(sum(o.total_paise) filter (where o.payment_status = 'paid'), 0)::text as spent
     from users u left join orders o on o.user_id = u.id
     group by u.id order by u.created_at desc limit 500`,
  );
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Customers</h1>
      <section className="card overflow-x-auto p-6">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="text-left text-xs text-charcoal/50"><th className="py-2 font-medium">Name</th><th className="py-2 font-medium">Email</th><th className="py-2 font-medium">Joined</th><th className="py-2 font-medium">Paid orders</th><th className="py-2 text-right font-medium">Spent</th></tr></thead>
          <tbody className="divide-y divide-stone/70">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-ivory/50">
                <td className="py-3"><Link href={`/admin/customers/${r.id}`} className="font-medium text-walnut hover:underline">{r.name || '—'}</Link>{r.role === 'admin' && <span className="ml-2 rounded-full bg-charcoal px-2 py-0.5 text-[10px] text-paper">admin</span>}</td>
                <td className="py-3">{r.email}</td>
                <td className="py-3 text-charcoal/65">{formatDateTime(r.created_at)}</td>
                <td className="py-3 tabular-nums">{r.orders}</td>
                <td className="py-3 text-right tabular-nums">{formatINR(Number(r.spent))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-xs text-charcoal/50">Guest checkouts are listed under Orders.</p>
      </section>
    </div>
  );
}
