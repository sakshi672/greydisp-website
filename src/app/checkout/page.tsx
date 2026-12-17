import type { Metadata } from 'next';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { CheckoutFlow, type SavedAddress } from '@/components/checkout/CheckoutFlow';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

export default async function CheckoutPage() {
  const user = await currentUser();
  const addresses = user
    ? await query<SavedAddress>(
        `select id, full_name, phone, house, street, locality, city, state, pin, country, is_default from addresses where user_id = $1 order by is_default desc, created_at desc`,
        [user.id],
      )
    : [];
  return (
    <div className="min-h-screen bg-paper pb-24 pt-24 lg:pt-28">
      <div className="container-gd">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">Checkout</h1>
        <CheckoutFlow user={user ? { name: user.name, email: user.email, phone: user.phone ?? '' } : null} addresses={addresses} />
      </div>
    </div>
  );
}
