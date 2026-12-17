import Link from 'next/link';
import { notFound } from 'next/navigation';
import { one, query } from '@/lib/db';
import { currentUser, type User } from '@/lib/auth';
import type { Order } from '@/lib/orders';
import { OrdersTable } from '../../OrdersTable';
import { formatDateTime } from '@/components/orders/OrderParts';
import { setUserRoleAction } from '../../actions';

export const metadata = { title: 'Customer' };

export default async function AdminCustomer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const u = await one<User>(`select id, email, name, phone, role, created_at from users where id = $1`, [id]);
  if (!u) notFound();
  const me = await currentUser();
  const [orders, addresses] = await Promise.all([
    query<Order>(`select * from orders where user_id = $1 order by created_at desc`, [id]),
    query<{ house: string; street: string; city: string; state: string; pin: string }>(`select house, street, city, state, pin from addresses where user_id = $1`, [id]),
  ]);
  return (
    <div className="space-y-6">
      <Link href="/admin/customers" className="text-sm text-charcoal/60 hover:text-charcoal">← Customers</Link>
      <h1 className="font-display text-3xl font-medium tracking-tight">{u.name || u.email}</h1>
      <section className="card grid gap-6 p-6 text-sm sm:grid-cols-3">
        <div><p className="text-xs text-charcoal/50">Email</p><p>{u.email}</p></div>
        <div><p className="text-xs text-charcoal/50">Phone</p><p>{u.phone ?? '—'}</p></div>
        <div><p className="text-xs text-charcoal/50">Joined</p><p>{formatDateTime(u.created_at)}</p></div>
        <div className="sm:col-span-3">
          <p className="text-xs text-charcoal/50">Saved addresses</p>
          {addresses.length ? addresses.map((a, i) => <p key={i}>{a.house}, {a.street}, {a.city}, {a.state} {a.pin}</p>) : <p>—</p>}
        </div>
        {me && me.id !== u.id && (
          <form action={setUserRoleAction} className="flex items-center gap-3 sm:col-span-3">
            <input type="hidden" name="user_id" value={u.id} />
            <input type="hidden" name="role" value={u.role === 'admin' ? 'customer' : 'admin'} />
            <span className="text-charcoal/60">Role: {u.role}</span>
            <button className="btn-ghost btn-sm">{u.role === 'admin' ? 'Revoke admin access' : 'Grant admin access'}</button>
          </form>
        )}
      </section>
      <section className="card p-6"><h2 className="font-medium">Order history</h2><OrdersTable orders={orders} /></section>
    </div>
  );
}
