import { notFound } from 'next/navigation';
import { loadOrderForViewer } from '@/lib/order-access';
import { getOrderItems } from '@/lib/orders';
import { getProduct } from '@/lib/products';
import { getSetting } from '@/lib/settings';
import { formatINR, formatRate } from '@/lib/money';
import { formatDateTime } from '@/components/orders/OrderParts';
import { PrintButton } from '@/components/orders/PrintButton';

export const metadata = { title: 'Invoice', robots: { index: false } };

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ t?: string }> }) {
  const { orderNumber } = await params;
  const { t } = await searchParams;
  const order = await loadOrderForViewer(orderNumber, t);
  if (!order || !order.invoice_number || !order.paid_at) notFound();
  const [items, tax, biz] = await Promise.all([getOrderItems(order.id), getSetting('tax'), getSetting('business')]);
  const hsn = (await getProduct(items[0]?.product_id ?? ''))?.hsn_code;
  const isTaxInvoice = !!tax.gstin;
  const half = order.gst_rate_bps / 2;
  const ph = (v: string | null, label: string) => v || <span className="rounded bg-amber-100 px-1 text-amber-900">[{label} not configured]</span>;

  return (
    <div className="min-h-screen bg-paper pb-16 pt-24 print:bg-white print:pt-0">
      <div className="container-gd max-w-3xl">
        <div className="mb-6 flex justify-end print:hidden"><PrintButton /></div>
        {/* An invoice is always black on white, whichever palette the site uses. */}
        <article data-palette="ivory" className="rounded-2xl bg-white p-8 text-charcoal ring-1 ring-stone print:ring-0 sm:p-12">
          <header className="flex flex-wrap items-start justify-between gap-6 border-b border-stone pb-6">
            <div>
              <p className="font-display text-lg font-semibold tracking-brand">GREYDISP</p>
              <p className="mt-2 text-sm text-charcoal/70">{ph(biz.legal_name, 'Legal name')}</p>
              <p className="text-sm text-charcoal/70 whitespace-pre-line">{ph(biz.address, 'Business address')}</p>
              <p className="text-sm text-charcoal/70">GSTIN: {ph(tax.gstin, 'GSTIN')}</p>
              <p className="text-sm text-charcoal/70">State: {ph(tax.seller_state, 'Seller state')}</p>
            </div>
            <div className="text-right text-sm">
              <h1 className="font-display text-2xl font-medium">{isTaxInvoice ? 'Tax Invoice' : 'Invoice'}</h1>
              <p className="mt-2">No. {order.invoice_number}</p>
              <p className="text-charcoal/60">Date: {formatDateTime(order.paid_at)}</p>
              <p className="text-charcoal/60">Order: {order.order_number}</p>
            </div>
          </header>
          <section className="grid gap-6 py-6 text-sm sm:grid-cols-2">
            <div>
              <p className="font-medium">Billed / shipped to</p>
              <p className="mt-1 text-charcoal/70">
                {order.full_name}<br />
                {order.ship_house}, {order.ship_street}{order.ship_locality ? `, ${order.ship_locality}` : ''}<br />
                {order.ship_city}, {order.ship_state} {order.ship_pin}, {order.ship_country}<br />
                {order.email} · {order.phone}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="font-medium">Place of supply</p>
              <p className="mt-1 text-charcoal/70">{order.ship_state}</p>
            </div>
          </section>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-stone text-left text-charcoal/60">
                <th className="py-2 font-medium">Item</th>
                <th className="py-2 font-medium">HSN</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Rate</th>
                <th className="py-2 text-right font-medium">Taxable value</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.product_id} className="border-b border-stone/60">
                  <td className="py-3">{i.name}</td>
                  <td className="py-3">{hsn ?? '—'}</td>
                  <td className="py-3 text-right">{i.quantity}</td>
                  <td className="py-3 text-right tabular-nums">{formatINR(i.unit_price_paise)}</td>
                  <td className="py-3 text-right tabular-nums">{formatINR(i.line_total_paise)}</td>
                </tr>
              ))}
              {order.shipping_paise > 0 && (
                <tr className="border-b border-stone/60">
                  <td className="py-3" colSpan={4}>Shipping{order.gst_on_shipping ? '' : ' (not subject to GST as configured)'}</td>
                  <td className="py-3 text-right tabular-nums">{formatINR(order.shipping_paise)}</td>
                </tr>
              )}
            </tbody>
          </table>
          <dl className="ml-auto mt-6 max-w-xs space-y-2 text-sm">
            {order.cgst_paise > 0 && <div className="flex justify-between"><dt>CGST @ {formatRate(half)}</dt><dd className="tabular-nums">{formatINR(order.cgst_paise)}</dd></div>}
            {order.sgst_paise > 0 && <div className="flex justify-between"><dt>SGST @ {formatRate(half)}</dt><dd className="tabular-nums">{formatINR(order.sgst_paise)}</dd></div>}
            {order.igst_paise > 0 && <div className="flex justify-between"><dt>IGST @ {formatRate(order.gst_rate_bps)}</dt><dd className="tabular-nums">{formatINR(order.igst_paise)}</dd></div>}
            <div className="flex justify-between border-t border-stone pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatINR(order.total_paise)}</dd></div>
          </dl>
          <p className="mt-10 text-xs text-charcoal/50">
            {isTaxInvoice ? 'This is a computer-generated tax invoice.' : 'GSTIN is not configured, so this document is not a valid tax invoice. Configure it in Admin → Settings.'}
          </p>
        </article>
      </div>
    </div>
  );
}
