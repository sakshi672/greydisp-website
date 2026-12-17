import 'server-only';
import { getSetting, getShippingRules, type ShippingRule, type ShippingSettings } from './settings';
import { getProduct, availableQuantity, type Product } from './products';
import type { Queryable } from './db';

export interface CartLineInput {
  productId: string;
  quantity: number;
}
export interface AddressForQuote {
  state?: string | null;
  pin?: string | null;
}

export interface QuoteLine {
  productId: string;
  name: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  available: number;
  problem?: string;
}

export interface Quote {
  lines: QuoteLine[];
  subtotalPaise: number;
  shipping: { status: 'ok' | 'needs_address' | 'not_configured' | 'not_serviceable'; paise: number | null; label: string };
  gst: { status: 'ok' | 'not_configured'; rateBps: number | null; paise: number | null; cgst: number; sgst: number; igst: number; onShipping: boolean };
  totalPaise: number | null;
  canCheckout: boolean;
  problems: string[];
}

export function computeShipping(
  s: ShippingSettings,
  rules: ShippingRule[],
  addr: AddressForQuote | undefined,
): Quote['shipping'] {
  if (s.mode === 'free') return { status: 'ok', paise: 0, label: 'Free' };
  if (s.mode === 'flat') {
    if (s.flat_paise == null) return { status: 'not_configured', paise: null, label: 'To be confirmed' };
    return { status: 'ok', paise: s.flat_paise, label: 'Flat rate' };
  }
  if (s.mode === 'location') {
    if (!addr?.pin && !addr?.state) return { status: 'needs_address', paise: null, label: 'Calculated at checkout' };
    const pin = (addr.pin ?? '').trim();
    const byPin = rules
      .filter((r) => r.match_type === 'pin_prefix' && pin.startsWith(r.match_value))
      .sort((a, b) => b.match_value.length - a.match_value.length)[0];
    if (byPin) return { status: 'ok', paise: byPin.amount_paise, label: 'Shipping' };
    const st = (addr.state ?? '').trim().toLowerCase();
    const byState = rules.find((r) => r.match_type === 'state' && r.match_value.trim().toLowerCase() === st);
    if (byState) return { status: 'ok', paise: byState.amount_paise, label: 'Shipping' };
    if (s.location_default_paise != null) return { status: 'ok', paise: s.location_default_paise, label: 'Shipping' };
    return { status: 'not_serviceable', paise: null, label: 'Not available for this location' };
  }
  return { status: 'not_configured', paise: null, label: 'To be confirmed' };
}

/** Builds an authoritative quote from database prices, stock and configuration. Never trusts client prices. */
export async function buildQuote(input: CartLineInput[], addr?: AddressForQuote, q?: Queryable): Promise<Quote> {
  // Inside a transaction (q) queries must run sequentially on that connection.
  const tax = await getSetting('tax', q);
  const shipSettings = await getSetting('shipping', q);
  const rules = await getShippingRules(q);
  const problems: string[] = [];
  const merged = new Map<string, number>();
  for (const l of input) {
    const qty = Math.floor(Number(l.quantity));
    if (!l.productId || !Number.isFinite(qty) || qty <= 0) continue;
    merged.set(l.productId, Math.min(99, (merged.get(l.productId) ?? 0) + qty));
  }

  const lines: QuoteLine[] = [];
  for (const [productId, quantity] of merged) {
    const p: Product | null = await getProduct(productId, q);
    if (!p) {
      problems.push('A product in your bag is no longer available.');
      continue;
    }
    const available = await availableQuantity(p, q);
    const line: QuoteLine = {
      productId,
      name: p.name,
      unitPricePaise: p.price_paise,
      quantity,
      lineTotalPaise: p.price_paise * quantity,
      available,
    };
    if (!p.is_active || p.manual_out_of_stock || available <= 0) line.problem = 'Currently out of stock';
    else if (quantity > available) line.problem = `Only ${available} available`;
    if (line.problem) problems.push(`${p.name}: ${line.problem}.`);
    lines.push(line);
  }

  const subtotalPaise = lines.reduce((s, l) => s + l.lineTotalPaise, 0);
  const shipping = computeShipping(shipSettings, rules, addr);

  let gst: Quote['gst'] = { status: 'not_configured', rateBps: null, paise: null, cgst: 0, sgst: 0, igst: 0, onShipping: !!tax.gst_on_shipping };
  if (tax.gst_rate_bps != null) {
    const base = subtotalPaise + (tax.gst_on_shipping && shipping.paise ? shipping.paise : 0);
    const paise = Math.round((base * tax.gst_rate_bps) / 10000);
    let cgst = 0, sgst = 0, igst = 0;
    const intra = tax.seller_state && addr?.state && tax.seller_state.trim().toLowerCase() === addr.state.trim().toLowerCase();
    if (intra) {
      cgst = Math.floor(paise / 2);
      sgst = paise - cgst;
    } else igst = paise;
    gst = { status: 'ok', rateBps: tax.gst_rate_bps, paise, cgst, sgst, igst, onShipping: !!tax.gst_on_shipping };
  }

  if (gst.status !== 'ok') problems.push('GST rate has not been configured yet, so checkout is temporarily unavailable.');
  if (shipping.status === 'not_configured') problems.push('Shipping charges have not been configured yet, so checkout is temporarily unavailable.');
  if (shipping.status === 'not_serviceable') problems.push('We do not ship to this location yet.');

  const totalPaise =
    gst.paise != null && shipping.paise != null ? subtotalPaise + shipping.paise + gst.paise : null;
  const canCheckout =
    lines.length > 0 && problems.length === 0 && gst.status === 'ok' && (shipping.status === 'ok' || shipping.status === 'needs_address');

  return { lines, subtotalPaise, shipping, gst, totalPaise, canCheckout, problems };
}
