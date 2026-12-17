'use client';
import { formatINR, formatRate } from '@/lib/money';
import type { QuoteDTO } from './useQuote';

export function PriceBreakdown({ quote, showSplit = false }: { quote: QuoteDTO; showSplit?: boolean }) {
  const g = quote.gst;
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'pt-3 text-base font-semibold text-charcoal' : 'text-sm text-charcoal/75'}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
  return (
    <dl className="space-y-2">
      {row('Subtotal (excl. GST)', formatINR(quote.subtotalPaise))}
      {row(
        'Shipping',
        quote.shipping.paise != null ? (quote.shipping.paise === 0 ? 'Free' : formatINR(quote.shipping.paise)) : quote.shipping.label,
      )}
      {g.status === 'ok' && g.rateBps != null ? (
        showSplit && (g.cgst || g.sgst) ? (
          <>
            {row(`CGST (${formatRate(g.rateBps / 2)})`, formatINR(g.cgst))}
            {row(`SGST (${formatRate(g.rateBps / 2)})`, formatINR(g.sgst))}
          </>
        ) : (
          row(`${showSplit && g.igst ? 'IGST' : 'GST'} (${formatRate(g.rateBps)}${g.onShipping ? ', incl. on shipping' : ''})`, formatINR(g.paise ?? 0))
        )
      ) : (
        row('GST', 'To be confirmed')
      )}
      <div className="border-t border-stone" />
      {row('Total payable', quote.totalPaise != null ? formatINR(quote.totalPaise) : '—', true)}
    </dl>
  );
}
