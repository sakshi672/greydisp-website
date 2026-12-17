import { query } from '@/lib/db';
import { getProduct } from '@/lib/products';
import { PRODUCT_ID } from '@/lib/seed';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { deleteImageAction, saveProductAction, uploadImageAction } from '../actions';

export const metadata = { title: 'Product' };

export default async function AdminProduct() {
  const p = (await getProduct(PRODUCT_ID))!;
  const images = await query<{ media_id: string; alt: string; filename: string }>(
    `select pi.media_id, pi.alt, m.filename from product_images pi join media m on m.id = pi.media_id where pi.product_id = $1 order by pi.sort`,
    [PRODUCT_ID],
  );
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Product</h1>
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-6">
          <ActionForm action={saveProductAction} className="space-y-4">
            <label className="block"><span className="label">Name</span><input name="name" defaultValue={p.name} className="field" required /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="label">Selling price (₹, excluding GST)</span><input name="price" defaultValue={(p.price_paise / 100).toString()} inputMode="decimal" className="field" required /></label>
              <label className="block"><span className="label">HSN code (for invoices)</span><input name="hsn" defaultValue={p.hsn_code ?? ''} className="field" /></label>
            </div>
            <label className="block"><span className="label">Short description</span><input name="short_description" defaultValue={p.short_description} className="field" /></label>
            <label className="block"><span className="label">Description</span><textarea name="description" defaultValue={p.description} rows={4} className="field" /></label>
            <label className="block">
              <span className="label">Specifications — one per line as “Label: Value”. Only list verified specifications.</span>
              <textarea name="specs" defaultValue={p.specs.map((s) => `${s.label}: ${s.value}`).join('\n')} rows={10} className="field font-mono text-xs" />
            </label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={p.is_active} className="rounded border-stone text-walnut" /> Available for purchase</label>
            <SubmitButton>Save product</SubmitButton>
          </ActionForm>
          <p className="mt-4 text-xs text-charcoal/50">GST rate is configured in Settings. Prices are always shown as “price + GST”.</p>
        </section>

        <section className="card p-6">
          <h2 className="font-medium">Gallery images</h2>
          <p className="mt-1 text-xs text-charcoal/55">Shown on the product page alongside the interactive 3D model.</p>
          <ul className="mt-4 grid grid-cols-2 gap-3">
            {images.map((i) => (
              <li key={i.media_id} className="overflow-hidden rounded-xl ring-1 ring-stone">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/media/${i.media_id}`} alt={i.alt} className="h-28 w-full object-cover" />
                <form action={deleteImageAction} className="flex items-center justify-between p-2 text-xs">
                  <span className="truncate text-charcoal/60">{i.alt || i.filename}</span>
                  <input type="hidden" name="media_id" value={i.media_id} />
                  <button className="text-red-700 hover:underline">Delete</button>
                </form>
              </li>
            ))}
          </ul>
          <ActionForm action={uploadImageAction} className="mt-5 space-y-3">
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/avif" required className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-charcoal file:px-4 file:py-2 file:text-paper" />
            <input name="alt" placeholder="Alt text (describe the image)" className="field" />
            <SubmitButton pendingText="Uploading…">Upload image</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
