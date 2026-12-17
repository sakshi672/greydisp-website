import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { one } from './db';
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from './session-token';

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: 'customer' | 'admin';
  created_at: string;
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function checkPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function startSession(u: Pick<User, 'id' | 'role' | 'email'>) {
  const token = await signSession({ sub: u.id, role: u.role, email: u.email });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Returns the signed-in user, re-reading the role from the database (never trusts the token alone). */
export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const claims = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  return one<User>(`select id, email, name, phone, role, created_at from users where id = $1`, [claims.sub]);
}

export async function requireUser(next = '/account'): Promise<User> {
  const u = await currentUser();
  if (!u) redirect(`/account/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireAdmin(): Promise<User> {
  const u = await currentUser();
  if (!u || u.role !== 'admin') redirect('/account/login?next=/admin');
  return u;
}
