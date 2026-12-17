import { query } from '@/lib/db';
import { getProduct, reservedQuantity } from '@/lib/products';
import { PRODUCT_ID } from '@/lib/seed';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { formatDateTime } from '@/components/orders/OrderParts';
import { saveInventoryAction } from '../actions';

export const metadata = { title: 'Inventory' };

export default async function AdminInventory() {
  const p = (await getProduct(PRODUCT_ID))!;
  const reserved = await reservedQuantity(PRODUCT_ID);
  const log = await query<{ delta: number; stock_after: number; reason: string; created_at: string; email: string | null }>(
    `select l.delta, l.stock_after, l.reason, l.created_at, u.email from inventory_log l left join users u on u.id = l.actor_id where l.product_id = $1 order by l.created_at desc limit 50`,
    [PRODUCT_ID],
  );
  const available = Math.max(0, p.stock - reserved);
  const low = p.low_stock_threshold != null && available <= p.low_stock_threshold;
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Inventory</h1>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><p className="text-xs text-charcoal/55">On hand</p><p className="mt-2 font-display text-3xl tabular-nums">{p.stock}</p></div>
        <div className="card p-5"><p className="text-xs text-charcoal/55">Held in active checkouts</p><p className="mt-2 font-display text-3xl tabular-nums">{reserved}</p></div>
        <div className={`card p-5 ${low ? 'ring-amber-300' : ''}`}><p className="text-xs text-charcoal/55">Available to sell {low && '· low stock'}</p><p className="mt-2 font-display text-3xl tabular-nums">{p.manual_out_of_stock ? 0 : available}</p></div>
      </section>
      <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
        <section className="card p-6">
          <h2 className="font-medium">Update stock</h2>
          <ActionForm action={saveInventoryAction} className="mt-4 space-y-4">
            <label className="block"><span className="label">Stock on hand (units)</span><input name="stock" defaultValue={p.stock} inputMode="numeric" className="field" required /></label>
            <label className="block"><span className="label">Low-stock threshold (blank = never show a low-stock notice)</span><input name="threshold" defaultValue={p.low_stock_threshold ?? ''} inputMode="numeric" className="field" /></label>
            <label className="block"><span className="label">Reason for change</span><input name="reason" placeholder="e.g. New batch received" className="field" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="manual_out_of_stock" defaultChecked={p.manual_out_of_stock} className="rounded border-stone text-walnut" /> Mark as out of stock (stops all purchases)</label>
            <SubmitButton>Save inventory</SubmitButton>
          </ActionForm>
          <p className="mt-4 text-xs text-charcoal/50">Stock is held for each customer during checkout and deducted only when a payment is verified. Customers see a low-stock notice with the real remaining quantity only when it is at or below your threshold.</p>
        </section>
        <section className="card p-6">
          <h2 className="font-medium">Stock history</h2>
          {log.length === 0 ? <p className="mt-3 text-sm text-charcoal/55">No changes yet.</p> : (
            <table className="mt-4 w-full text-sm">
              <thead><tr className="text-left text-xs text-charcoal/50"><th className="py-2 font-medium">When</th><th className="py-2 font-medium">Change</th><th className="py-2 font-medium">After</th><th className="py-2 font-medium">Reason</th></tr></thead>
              <tbody className="divide-y divide-stone/70">
                {log.map((l, i) => (
                  <tr key={i}>
                    <td className="py-2 text-charcoal/65">{formatDateTime(l.created_at)}</td>
                    <td className={`py-2 tabular-nums ${l.delta < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{l.delta > 0 ? `+${l.delta}` : l.delta}</td>
                    <td className="py-2 tabular-nums">{l.stock_after}</td>
                    <td className="py-2 text-charcoal/70">{l.reason}{l.email ? ` · ${l.email}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
