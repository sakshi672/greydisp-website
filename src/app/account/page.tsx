import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { query } from '@/lib/db';
import type { Order } from '@/lib/orders';
import { formatINR, INDIAN_STATES } from '@/lib/money';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { StatusBadge, formatDateTime } from '@/components/orders/OrderParts';
import type { SavedAddress } from '@/components/checkout/CheckoutFlow';
import { addAddressAction, changePasswordAction, defaultAddressAction, deleteAddressAction, logoutAction, updateProfileAction } from './actions';

export const metadata = { title: 'Your account' };

export default async function AccountPage() {
  const user = await requireUser('/account');
  const [orders, addresses] = await Promise.all([
    query<Order>(`select * from orders where user_id = $1 order by created_at desc limit 50`, [user.id]),
    query<SavedAddress>(`select id, full_name, phone, house, street, locality, city, state, pin, country, is_default from addresses where user_id = $1 order by is_default desc, created_at desc`, [user.id]),
  ]);
  return (
    <div className="min-h-screen bg-paper pb-24 pt-28">
      <div className="container-gd">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Your account</p>
            <h1 className="mt-3 font-display text-4xl font-medium tracking-tight">Hello, {user.name.split(' ')[0] || 'there'}.</h1>
          </div>
          <div className="flex gap-2">
            {user.role === 'admin' && <Link href="/admin" className="btn-ghost btn-sm">Admin dashboard</Link>}
            <form action={logoutAction}><button className="btn-ghost btn-sm">Sign out</button></form>
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <section aria-labelledby="orders-h">
            <h2 id="orders-h" className="font-display text-2xl font-medium">Orders</h2>
            {orders.length === 0 ? (
              <p className="mt-4 text-charcoal/60">No orders yet. <Link href="/product" className="text-walnut underline-offset-4 hover:underline">Shop Greydisp</Link></p>
            ) : (
              <ul className="mt-6 divide-y divide-stone rounded-3xl bg-surface ring-1 ring-stone/70">
                {orders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/order/${o.order_number}`} className="flex flex-wrap items-center justify-between gap-3 p-5 transition hover:bg-ivory/60">
                      <div>
                        <p className="font-medium">{o.order_number}</p>
                        <p className="text-xs text-charcoal/55">{formatDateTime(o.created_at)}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <StatusBadge status={o.status} />
                        <span className="text-sm tabular-nums">{formatINR(o.total_paise)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <h2 className="mt-14 font-display text-2xl font-medium">Saved addresses</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {addresses.map((a) => (
                <li key={a.id} className="rounded-2xl bg-surface p-5 text-sm ring-1 ring-stone/70">
                  <p className="font-medium">{a.full_name} {a.is_default && <span className="ml-2 rounded-full bg-ivory px-2 py-0.5 text-[10px] uppercase tracking-wider text-walnut">Default</span>}</p>
                  <p className="mt-1 text-charcoal/65">{a.house}, {a.street}{a.locality ? `, ${a.locality}` : ''}<br />{a.city}, {a.state} {a.pin}<br />{a.phone}</p>
                  <div className="mt-3 flex gap-3 text-xs">
                    {!a.is_default && <form action={defaultAddressAction}><input type="hidden" name="id" value={a.id} /><button className="text-walnut hover:underline">Make default</button></form>}
                    <form action={deleteAddressAction}><input type="hidden" name="id" value={a.id} /><button className="text-charcoal/50 hover:text-red-700 hover:underline">Remove</button></form>
                  </div>
                </li>
              ))}
            </ul>
            <details className="mt-6 rounded-2xl bg-surface p-5 ring-1 ring-stone/70">
              <summary className="cursor-pointer text-sm font-medium">Add an address</summary>
              <ActionForm action={addAddressAction} className="mt-5 grid gap-3 sm:grid-cols-2">
                <input name="full_name" placeholder="Full name" defaultValue={user.name} className="field" />
                <input name="phone" placeholder="Mobile number" defaultValue={user.phone ?? ''} className="field" inputMode="tel" />
                <input name="house" placeholder="House / Flat number" required className="field" />
                <input name="street" placeholder="Street" required className="field" />
                <input name="locality" placeholder="Locality" className="field" />
                <input name="city" placeholder="City" required className="field" />
                <select name="state" required className="field" defaultValue=""><option value="" disabled>State</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>
                <input name="pin" placeholder="PIN code" required pattern="[1-9][0-9]{5}" className="field" inputMode="numeric" />
                <div className="sm:col-span-2"><SubmitButton>Save address</SubmitButton></div>
              </ActionForm>
            </details>
          </section>

          <section aria-labelledby="profile-h" className="space-y-8">
            <div className="card p-6">
              <h2 id="profile-h" className="font-display text-xl font-medium">Profile</h2>
              <ActionForm action={updateProfileAction} className="mt-5 space-y-3">
                <label className="block"><span className="label">Name</span><input name="name" defaultValue={user.name} className="field" /></label>
                <label className="block"><span className="label">Email</span><input value={user.email} disabled className="field opacity-60" /></label>
                <label className="block"><span className="label">Mobile</span><input name="phone" defaultValue={user.phone ?? ''} className="field" inputMode="tel" /></label>
                <SubmitButton>Save profile</SubmitButton>
              </ActionForm>
            </div>
            <div className="card p-6">
              <h2 className="font-display text-xl font-medium">Password</h2>
              <ActionForm action={changePasswordAction} className="mt-5 space-y-3">
                <input name="current" type="password" placeholder="Current password" autoComplete="current-password" className="field" />
                <input name="next" type="password" placeholder="New password (10+ characters)" autoComplete="new-password" className="field" />
                <SubmitButton>Change password</SubmitButton>
              </ActionForm>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
