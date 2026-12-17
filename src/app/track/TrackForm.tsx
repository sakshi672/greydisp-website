'use client';
import { useActionState } from 'react';
import { trackAction, type TrackResult } from './actions';
import { SubmitButton } from '@/components/ui/ActionForm';
import { STATUS_LABEL, PAYMENT_LABEL } from '@/lib/order-status';

const fmt = (s: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(s));

export function TrackForm() {
  const [state, action] = useActionState<TrackResult | undefined, FormData>(trackAction, undefined);
  return (
    <>
      <form action={action} className="card mt-8 grid gap-4 p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-8">
        <label className="block"><span className="label">Order number</span><input name="order" required placeholder="GD261210-XXXXX" className="field uppercase" /></label>
        <label className="block"><span className="label">Email or phone</span><input name="contact" required className="field" /></label>
        <SubmitButton pendingText="Looking up…">Track</SubmitButton>
      </form>
      {state?.error && <p className="mt-4 text-sm text-red-700" role="alert">{state.error}</p>}
      {state?.order && (
        <section className="card mt-8 p-6 sm:p-8" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl font-medium">{state.order.number}</h2>
            <p className="text-sm text-charcoal/60">Placed {fmt(state.order.placedAt)} · Shipping to {state.order.city}</p>
          </div>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-ivory p-4"><dt className="text-xs text-charcoal/55">Order status</dt><dd className="mt-1 font-medium">{STATUS_LABEL[state.order.status] ?? state.order.status}</dd></div>
            <div className="rounded-2xl bg-ivory p-4"><dt className="text-xs text-charcoal/55">Payment</dt><dd className="mt-1 font-medium">{PAYMENT_LABEL[state.order.paymentStatus] ?? state.order.paymentStatus}</dd></div>
            <div className="rounded-2xl bg-ivory p-4 sm:col-span-2">
              <dt className="text-xs text-charcoal/55">Shipment</dt>
              <dd className="mt-1 text-sm">
                {state.order.trackingNumber ? (
                  <>
                    {state.order.carrier && <>{state.order.carrier} · </>}{state.order.trackingNumber}
                    {state.order.trackingUrl && /^https?:\/\//.test(state.order.trackingUrl) && (
                      <a href={state.order.trackingUrl} target="_blank" rel="noopener noreferrer" className="ml-2 text-walnut underline-offset-4 hover:underline">Track with carrier →</a>
                    )}
                  </>
                ) : (
                  'Shipment details will appear here once your order ships.'
                )}
              </dd>
            </div>
          </dl>
          <ol className="relative mt-8 space-y-5 border-l border-stone pl-6">
            {state.events?.map((e, i) => (
              <li key={i} className="relative">
                <span className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${i === (state.events?.length ?? 0) - 1 ? 'bg-walnut' : 'bg-charcoal/40'}`} />
                <p className="text-sm font-medium">{STATUS_LABEL[e.status] ?? e.status}</p>
                <p className="text-xs text-charcoal/55">{fmt(e.created_at)}</p>
                {e.note && <p className="mt-1 text-sm text-charcoal/70">{e.note}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
