import 'server-only';
import crypto from 'node:crypto';
import { getOrderByNumber, type Order } from './orders';
import { currentUser } from './auth';

function tokenMatches(a: string, b: string | undefined | null) {
  if (!b) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** An order is visible to its owner, to an admin, or to whoever holds its unguessable access token (guest checkout). */
export async function loadOrderForViewer(orderNumber: string, token?: string | null): Promise<Order | null> {
  const order = await getOrderByNumber(orderNumber);
  if (!order) return null;
  if (tokenMatches(order.access_token, token)) return order;
  const user = await currentUser();
  if (user && (user.role === 'admin' || user.id === order.user_id)) return order;
  return null;
}
