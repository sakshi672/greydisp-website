import { NextResponse } from 'next/server';
import { checkoutSchema, firstError } from '@/lib/validation';
import { createOrder, CheckoutError } from '@/lib/orders';
import { currentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';

/** Creates a pending order, reserves stock, and opens a gateway payment. Totals are computed here, never trusted from the client. */
export async function POST(req: Request) {
  if (!(await rateLimit('checkout', 20))) {
    return NextResponse.json({ error: 'Too many checkout attempts. Please wait a few minutes and try again.' }, { status: 429 });
  }
  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const user = await currentUser();
  const { items, customer, address, saveAddress } = parsed.data;
  try {
    const { order, init } = await createOrder({ items, customer, address }, user?.id ?? null);
    if (user && saveAddress) {
      const exists = await query(`select 1 from addresses where user_id = $1 and house = $2 and street = $3 and pin = $4`, [user.id, address.house, address.street, address.pin]);
      if (exists.length === 0) {
        await query(
          `insert into addresses (user_id, full_name, phone, house, street, locality, city, state, pin, country, is_default)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, not exists (select 1 from addresses where user_id = $1))`,
          [user.id, customer.fullName, customer.phone, address.house, address.street, address.locality, address.city, address.state, address.pin, address.country],
        );
      }
    }
    return NextResponse.json({
      orderNumber: order.order_number,
      accessToken: order.access_token,
      totalPaise: order.total_paise,
      payment: init,
    });
  } catch (e) {
    if (e instanceof CheckoutError) return NextResponse.json({ error: e.message, problems: e.problems }, { status: 409 });
    console.error('[checkout]', e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
