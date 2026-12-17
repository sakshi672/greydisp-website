'use server';
import { revalidatePath } from 'next/cache';
import { query, tx, one } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { getSetting, setSetting, type ShippingMode } from '@/lib/settings';
import { PRODUCT_ID } from '@/lib/seed';
import { adminCancel, adminRefund, adminSetStatus, adminUpdateShipment } from '@/lib/orders';
import { INDIAN_STATES } from '@/lib/money';

type S = { error?: string; ok?: string } | undefined;

/** "15,000.50" → 1500050 paise. Returns null for blank, NaN for invalid. */
function rupeesToPaise(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? '').replace(/[₹,\s]/g, '');
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}
function intOrNull(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? '').trim();
  if (!s) return null;
  return /^\d+$/.test(s) ? Number(s) : NaN;
}
function str(v: FormDataEntryValue | null, max = 2000) {
  return String(v ?? '').trim().slice(0, max);
}

const done = (paths: string[]) => paths.forEach((p) => revalidatePath(p, 'layout'));

/* ------------------------------- Product ------------------------------- */

export async function saveProductAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const price = rupeesToPaise(fd.get('price'));
  if (price == null || Number.isNaN(price) || price <= 0) return { error: 'Enter a valid selling price in rupees.' };
  const name = str(fd.get('name'), 120);
  if (name.length < 2) return { error: 'Product name is required.' };
  const specs = str(fd.get('specs'), 8000)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : null;
    })
    .filter(Boolean);
  await query(
    `update products set name = $2, short_description = $3, description = $4, price_paise = $5, hsn_code = $6, specs = $7::jsonb, is_active = $8, updated_at = now() where id = $1`,
    [PRODUCT_ID, name, str(fd.get('short_description'), 300), str(fd.get('description'), 4000), price, str(fd.get('hsn'), 20) || null, JSON.stringify(specs), fd.get('is_active') === 'on'],
  );
  done(['/']);
  return { ok: 'Product saved.' };
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

export async function uploadImageAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const file = fd.get('image');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose an image file.' };
  if (!IMAGE_TYPES.includes(file.type)) return { error: 'Use a JPEG, PNG, WebP or AVIF image.' };
  if (file.size > 4 * 1024 * 1024) return { error: 'Images must be 4 MB or smaller.' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  await tx(async (q) => {
    const m = await q.query<{ id: string }>(`insert into media (filename, content_type, data) values ($1, $2, $3) returning id`, [file.name.slice(0, 200), file.type, bytes]);
    const n = await q.query<{ n: number }>(`select coalesce(max(sort), 0)::int + 1 as n from product_images where product_id = $1`, [PRODUCT_ID]);
    await q.query(`insert into product_images (product_id, media_id, alt, sort) values ($1, $2, $3, $4)`, [PRODUCT_ID, m[0].id, str(fd.get('alt'), 200), n[0].n]);
  });
  done(['/']);
  return { ok: 'Image uploaded.' };
}

export async function deleteImageAction(fd: FormData) {
  await requireAdmin();
  const mediaId = str(fd.get('media_id'), 64);
  await query(`delete from media where id = $1`, [mediaId]);
  done(['/']);
}

/* ------------------------------ Inventory ------------------------------ */

export async function saveInventoryAction(_: S, fd: FormData): Promise<S> {
  const admin = await requireAdmin();
  const stock = intOrNull(fd.get('stock'));
  const threshold = intOrNull(fd.get('threshold'));
  if (stock == null || Number.isNaN(stock) || stock > 1_000_000) return { error: 'Enter a whole-number stock quantity.' };
  if (threshold != null && Number.isNaN(threshold)) return { error: 'Low-stock threshold must be a whole number (or blank to disable).' };
  const reason = str(fd.get('reason'), 200) || 'manual update';
  await tx(async (q) => {
    const cur = (await q.query<{ stock: number }>(`select stock from products where id = $1 for update`, [PRODUCT_ID]))[0];
    await q.query(`update products set stock = $2, low_stock_threshold = $3, manual_out_of_stock = $4, updated_at = now() where id = $1`, [
      PRODUCT_ID, stock, threshold, fd.get('manual_out_of_stock') === 'on',
    ]);
    if (cur.stock !== stock) {
      await q.query(`insert into inventory_log (product_id, delta, stock_after, reason, actor_id) values ($1,$2,$3,$4,$5)`, [
        PRODUCT_ID, stock - cur.stock, stock, `admin: ${reason}`, admin.id,
      ]);
    }
  });
  done(['/']);
  return { ok: 'Inventory updated.' };
}

/* -------------------------------- Orders -------------------------------- */

export async function setOrderStatusAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  try {
    await adminSetStatus(str(fd.get('order_id'), 64), str(fd.get('status'), 40), str(fd.get('note'), 500) || null);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/orders');
  return { ok: 'Status updated and customer notified.' };
}

export async function shipmentAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const url = str(fd.get('tracking_url'), 500);
  if (url && !/^https:\/\//.test(url)) return { error: 'Tracking URL must start with https://' };
  await adminUpdateShipment(str(fd.get('order_id'), 64), { carrier: str(fd.get('carrier'), 80), tracking_number: str(fd.get('tracking_number'), 80), tracking_url: url });
  revalidatePath('/admin/orders');
  return { ok: 'Shipment details saved.' };
}

export async function cancelOrderAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  try {
    await adminCancel(str(fd.get('order_id'), 64), str(fd.get('reason'), 300));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/orders');
  return { ok: 'Order cancelled and reserved stock released.' };
}

export async function refundOrderAction(_: S, fd: FormData): Promise<S> {
  const admin = await requireAdmin();
  if (fd.get('confirm') !== 'on') return { error: 'Tick the confirmation box to issue a full refund.' };
  try {
    await adminRefund(str(fd.get('order_id'), 64), fd.get('restock') === 'on', admin.id);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/admin/orders');
  done(['/']);
  return { ok: 'Refund submitted to the payment gateway.' };
}

export async function clearAttentionAction(fd: FormData) {
  await requireAdmin();
  await query(`update orders set needs_attention = null where id = $1`, [str(fd.get('order_id'), 64)]);
  revalidatePath('/admin/orders');
}

export async function saveOrderNoteAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  await query(`update orders set admin_note = $2 where id = $1`, [str(fd.get('order_id'), 64), str(fd.get('note'), 2000) || null]);
  revalidatePath('/admin/orders');
  return { ok: 'Note saved.' };
}

/* ------------------------------- Settings ------------------------------- */

export async function saveTaxAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const rateRaw = str(fd.get('gst_rate'), 10);
  let bps: number | null = null;
  if (rateRaw) {
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(rateRaw)) return { error: 'Enter the GST rate as a percentage, e.g. 18 or 12.5.' };
    bps = Math.round(Number(rateRaw) * 100);
    if (bps > 5000) return { error: 'GST rate looks too high.' };
  }
  const gstin = str(fd.get('gstin'), 15).toUpperCase();
  if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return { error: 'GSTIN format is not valid.' };
  const sellerState = str(fd.get('seller_state'), 80);
  if (sellerState && !INDIAN_STATES.includes(sellerState)) return { error: 'Choose a valid state.' };
  await setSetting('tax', { gst_rate_bps: bps, gst_on_shipping: fd.get('gst_on_shipping') === 'on', seller_state: sellerState || null, gstin: gstin || null });
  done(['/']);
  return { ok: 'Tax settings saved.' };
}

export async function saveShippingAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const modeRaw = str(fd.get('mode'), 20);
  const mode: ShippingMode = modeRaw === 'free' || modeRaw === 'flat' || modeRaw === 'location' ? modeRaw : null;
  const flat = rupeesToPaise(fd.get('flat'));
  const def = rupeesToPaise(fd.get('location_default'));
  if (Number.isNaN(flat) || Number.isNaN(def)) return { error: 'Enter amounts in rupees, e.g. 250 or 99.50.' };
  if (mode === 'flat' && flat == null) return { error: 'Enter the flat shipping amount.' };
  await setSetting('shipping', { mode, flat_paise: flat, location_default_paise: def });
  done(['/']);
  return { ok: 'Shipping settings saved.' };
}

export async function addShippingRuleAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const type = str(fd.get('match_type'), 20);
  const value = str(fd.get('match_value'), 80);
  const amount = rupeesToPaise(fd.get('amount'));
  if (type !== 'state' && type !== 'pin_prefix') return { error: 'Choose a rule type.' };
  if (type === 'pin_prefix' && !/^\d{1,6}$/.test(value)) return { error: 'PIN prefix must be 1–6 digits.' };
  if (type === 'state' && !INDIAN_STATES.includes(value)) return { error: 'Choose a valid state.' };
  if (amount == null || Number.isNaN(amount)) return { error: 'Enter the shipping charge in rupees.' };
  await query(`insert into shipping_rules (match_type, match_value, amount_paise) values ($1, $2, $3)`, [type, value, amount]);
  revalidatePath('/admin/settings');
  return { ok: 'Rule added.' };
}

export async function deleteShippingRuleAction(fd: FormData) {
  await requireAdmin();
  await query(`delete from shipping_rules where id = $1`, [str(fd.get('id'), 64)]);
  revalidatePath('/admin/settings');
}

export async function saveBusinessAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const n = (k: string, m = 300) => str(fd.get(k), m) || null;
  await setSetting('business', { legal_name: n('legal_name'), address: n('address', 600), email: n('email'), phone: n('phone'), support_hours: n('support_hours') });
  const social = { instagram: '', x: '', linkedin: '', youtube: '', facebook: '' };
  for (const k of Object.keys(social) as (keyof typeof social)[]) {
    const v = str(fd.get(`social_${k}`), 300);
    if (v && !/^https:\/\//.test(v)) return { error: `${k} link must start with https://` };
    social[k] = v;
  }
  await setSetting('social', social);
  const mins = intOrNull(fd.get('reservation_minutes'));
  if (mins == null || Number.isNaN(mins) || mins < 5 || mins > 120) return { error: 'Stock hold time must be between 5 and 120 minutes.' };
  await setSetting('checkout', { reservation_minutes: mins });
  done(['/']);
  return { ok: 'Settings saved.' };
}

/* --------------------------------- Pages --------------------------------- */

export async function savePageAction(_: S, fd: FormData): Promise<S> {
  await requireAdmin();
  const slug = str(fd.get('slug'), 40);
  const exists = await one(`select 1 from pages where slug = $1`, [slug]);
  if (!exists) return { error: 'Unknown page.' };
  const title = str(fd.get('title'), 120);
  if (!title) return { error: 'Title is required.' };
  await query(`update pages set title = $2, body = $3, updated_at = now() where slug = $1`, [slug, title, str(fd.get('body'), 50000)]);
  done(['/']);
  return { ok: 'Page published.' };
}

export async function setUserRoleAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = str(fd.get('user_id'), 64);
  const role = str(fd.get('role'), 20);
  if (id === admin.id || (role !== 'admin' && role !== 'customer')) return;
  await query(`update users set role = $2 where id = $1`, [id, role]);
  revalidatePath('/admin/customers');
}

export async function getCheckoutSettings() {
  await requireAdmin();
  return getSetting('checkout');
}
