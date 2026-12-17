import 'server-only';
import { one, query, type Queryable } from './db';

export interface TaxSettings {
  gst_rate_bps: number | null;
  gst_on_shipping: boolean;
  seller_state: string | null;
  gstin: string | null;
}
export type ShippingMode = 'free' | 'flat' | 'location' | null;
export interface ShippingSettings {
  mode: ShippingMode;
  flat_paise: number | null;
  location_default_paise: number | null;
}
export interface BusinessSettings {
  legal_name: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
  support_hours: string | null;
}
export type SocialSettings = Record<'instagram' | 'x' | 'linkedin' | 'youtube' | 'facebook', string>;
export interface CheckoutSettings {
  reservation_minutes: number;
}

interface SettingsMap {
  tax: TaxSettings;
  shipping: ShippingSettings;
  business: BusinessSettings;
  social: SocialSettings;
  checkout: CheckoutSettings;
}

export async function getSetting<K extends keyof SettingsMap>(key: K, q?: Queryable): Promise<SettingsMap[K]> {
  const sql = `select value from settings where key = $1`;
  const row = q ? (await q.query<{ value: SettingsMap[K] }>(sql, [key]))[0] : await one<{ value: SettingsMap[K] }>(sql, [key]);
  if (!row) throw new Error(`Missing setting ${key}`);
  return row.value;
}

export async function setSetting<K extends keyof SettingsMap>(key: K, value: SettingsMap[K]) {
  await query(
    `insert into settings (key, value, updated_at) values ($1, $2::jsonb, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

export interface ShippingRule {
  id: string;
  match_type: 'state' | 'pin_prefix';
  match_value: string;
  amount_paise: number;
}

export async function getShippingRules(q?: Queryable): Promise<ShippingRule[]> {
  const sql = `select id, match_type, match_value, amount_paise from shipping_rules order by match_type, match_value`;
  return q ? q.query<ShippingRule>(sql) : query<ShippingRule>(sql);
}
