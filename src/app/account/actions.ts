'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { one, query } from '@/lib/db';
import { checkPassword, currentUser, endSession, hashPassword, requireUser, startSession } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { addressSchema } from '@/lib/validation';

export type FormState = { error?: string; ok?: string } | undefined;

function safeNext(n: FormDataEntryValue | null) {
  const s = typeof n === 'string' ? n : '';
  return s.startsWith('/') && !s.startsWith('//') ? s : '/account';
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().toLowerCase().email('Please enter a valid email'),
  password: z.string().min(10, 'Use at least 10 characters').max(200),
});

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await rateLimit('register', 8))) return { error: 'Too many attempts. Please try again later.' };
  const r = registerSchema.safeParse({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password') });
  if (!r.success) return { error: r.error.issues[0].message };
  const exists = await one(`select 1 from users where email = $1`, [r.data.email]);
  if (exists) return { error: 'An account with this email already exists. Please sign in.' };
  const hash = await hashPassword(r.data.password);
  const u = await one<{ id: string; role: 'customer' | 'admin'; email: string }>(
    `insert into users (email, password_hash, name) values ($1, $2, $3) returning id, role, email`,
    [r.data.email, hash, r.data.name],
  );
  await startSession(u!);
  redirect(safeNext(fd.get('next')));
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await rateLimit('login', 10))) return { error: 'Too many attempts. Please try again later.' };
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  const u = await one<{ id: string; role: 'customer' | 'admin'; email: string; password_hash: string }>(
    `select id, role, email, password_hash from users where email = $1`,
    [email],
  );
  // Same message either way so accounts cannot be enumerated.
  if (!u || !(await checkPassword(password, u.password_hash))) return { error: 'Email or password is incorrect.' };
  await startSession(u);
  const next = safeNext(fd.get('next'));
  redirect(u.role === 'admin' && next === '/account' ? '/admin' : next);
}

export async function logoutAction() {
  await endSession();
  redirect('/');
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  const name = String(fd.get('name') ?? '').trim().slice(0, 120);
  const phone = String(fd.get('phone') ?? '').replace(/[\s-]/g, '').slice(0, 15);
  if (name.length < 2) return { error: 'Please enter your name.' };
  if (phone && !/^(\+91)?[6-9]\d{9}$/.test(phone)) return { error: 'Please enter a valid 10-digit mobile number.' };
  await query(`update users set name = $2, phone = $3 where id = $1`, [u.id, name, phone || null]);
  revalidatePath('/account');
  return { ok: 'Profile saved.' };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  const cur = String(fd.get('current') ?? '');
  const next = String(fd.get('next') ?? '');
  if (next.length < 10) return { error: 'New password must be at least 10 characters.' };
  const row = await one<{ password_hash: string }>(`select password_hash from users where id = $1`, [u.id]);
  if (!row || !(await checkPassword(cur, row.password_hash))) return { error: 'Current password is incorrect.' };
  await query(`update users set password_hash = $2 where id = $1`, [u.id, await hashPassword(next)]);
  return { ok: 'Password updated.' };
}

export async function addAddressAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requireUser();
  const r = addressSchema.safeParse({
    house: fd.get('house'), street: fd.get('street'), locality: fd.get('locality') ?? '', city: fd.get('city'),
    state: fd.get('state'), pin: fd.get('pin'), country: 'India',
  });
  if (!r.success) return { error: r.error.issues[0].message };
  const fullName = String(fd.get('full_name') ?? '').trim() || u.name;
  const phone = String(fd.get('phone') ?? '').replace(/[\s-]/g, '') || u.phone || '';
  if (!/^(\+91)?[6-9]\d{9}$/.test(phone)) return { error: 'Please enter a valid 10-digit mobile number.' };
  const a = r.data;
  await query(
    `insert into addresses (user_id, full_name, phone, house, street, locality, city, state, pin, country, is_default)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, not exists (select 1 from addresses where user_id = $1))`,
    [u.id, fullName, phone, a.house, a.street, a.locality, a.city, a.state, a.pin, a.country],
  );
  revalidatePath('/account');
  return { ok: 'Address saved.' };
}

export async function deleteAddressAction(fd: FormData) {
  const u = await currentUser();
  if (!u) return;
  await query(`delete from addresses where id = $1 and user_id = $2`, [String(fd.get('id')), u.id]);
  revalidatePath('/account');
}

export async function defaultAddressAction(fd: FormData) {
  const u = await currentUser();
  if (!u) return;
  const id = String(fd.get('id'));
  await query(`update addresses set is_default = (id = $1) where user_id = $2`, [id, u.id]);
  revalidatePath('/account');
}
