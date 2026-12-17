import 'server-only';
import { one, query, type Queryable } from './db';
import { PRODUCT_ID } from './seed';

export interface Product {
  id: string;
  name: string;
  short_description: string;
  description: string;
  price_paise: number;
  currency: string;
  hsn_code: string | null;
  stock: number;
  low_stock_threshold: number | null;
  is_active: boolean;
  manual_out_of_stock: boolean;
  specs: { label: string; value: string }[];
}

export type StockState = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface PublicProduct {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  pricePaise: number;
  specs: { label: string; value: string }[];
  stockState: StockState;
  /** Exact remaining quantity, exposed only when at/below the admin's low-stock threshold. */
  lowStockRemaining: number | null;
  maxPerOrder: number;
  images: { id: string; alt: string }[];
}

const COLS = `id, name, short_description, description, price_paise, currency, hsn_code, stock,
  low_stock_threshold, is_active, manual_out_of_stock, specs`;

export async function getProduct(id: string, q?: Queryable): Promise<Product | null> {
  if (q) return (await q.query<Product>(`select ${COLS} from products where id = $1`, [id]))[0] ?? null;
  return one<Product>(`select ${COLS} from products where id = $1`, [id]);
}

export async function reservedQuantity(productId: string, q?: Queryable, excludeOrderId?: string): Promise<number> {
  const sql = `select coalesce(sum(quantity), 0)::int as n from reservations
     where product_id = $1 and state = 'active' and expires_at > now() ${excludeOrderId ? 'and order_id <> $2' : ''}`;
  const params = excludeOrderId ? [productId, excludeOrderId] : [productId];
  const rows = q ? await q.query<{ n: number }>(sql, params) : await query<{ n: number }>(sql, params);
  return Number(rows[0]?.n ?? 0);
}

export async function availableQuantity(p: Product, q?: Queryable): Promise<number> {
  if (!p.is_active || p.manual_out_of_stock) return 0;
  return Math.max(0, p.stock - (await reservedQuantity(p.id, q)));
}

export async function getPublicProduct(id = PRODUCT_ID): Promise<PublicProduct | null> {
  const p = await getProduct(id);
  if (!p) return null;
  const available = await availableQuantity(p);
  let stockState: StockState = 'in_stock';
  if (available <= 0) stockState = 'out_of_stock';
  else if (p.low_stock_threshold != null && available <= p.low_stock_threshold) stockState = 'low_stock';
  const images = await query<{ id: string; alt: string }>(
    `select m.id, pi.alt from product_images pi join media m on m.id = pi.media_id where pi.product_id = $1 order by pi.sort, m.created_at`,
    [id],
  );
  return {
    id: p.id,
    name: p.name,
    shortDescription: p.short_description,
    description: p.description,
    pricePaise: p.price_paise,
    specs: p.specs,
    stockState,
    lowStockRemaining: stockState === 'low_stock' ? available : null,
    maxPerOrder: Math.max(0, Math.min(10, available)),
    images,
  };
}
