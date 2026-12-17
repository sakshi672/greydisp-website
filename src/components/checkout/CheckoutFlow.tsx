'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '../cart/CartProvider';
import { useQuote } from '../cart/useQuote';
import { PriceBreakdown } from '../cart/PriceBreakdown';
import { DeviceThumb } from '../ui/DeviceThumb';
import { addressSchema, customerSchema } from '@/lib/validation';
import { formatINR, INDIAN_STATES } from '@/lib/money';
import { openPayment } from './gateways';

export interface SavedAddress {
  id: string; full_name: string; phone: string; house: string; street: string; locality: string;
  city: string; state: string; pin: string; country: string; is_default: boolean;
}

type Step = 1 | 2 | 3;
const emptyAddress = { house: '', street: '', locality: '', city: '', state: '', pin: '', country: 'India' as const };

export function CheckoutFlow({ user, addresses }: { user: { name: string; email: string; phone: string } | null; addresses: SavedAddress[] }) {
  const router = useRouter();
  const { items, hydrated, clear } = useCart();
  const [step, setStep] = useState<Step>(1);
  const [customer, setCustomer] = useState({ fullName: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '' });
  const def = addresses.find((a) => a.is_default) ?? addresses[0];
  const [address, setAddress] = useState(def ? { house: def.house, street: def.street, locality: def.locality, city: def.city, state: def.state, pin: def.pin, country: 'India' as const } : emptyAddress);
  const [saveAddress, setSaveAddress] = useState(!!user && addresses.length === 0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const addressReady = step >= 3;
  const { quote, loading } = useQuote(items, addressReady ? { state: address.state, pin: address.pin } : undefined);

  useEffect(() => {
    if (hydrated && items.length === 0 && !paying) router.replace('/product');
  }, [hydrated, items.length, paying, router]);

  const validate = (which: 'customer' | 'address') => {
    const r = which === 'customer' ? customerSchema.safeParse(customer) : addressSchema.safeParse(address);
    if (r.success) {
      setErrors({});
      return true;
    }
    const e: Record<string, string> = {};
    for (const i of r.error.issues) e[String(i.path[0])] = i.message;
    setErrors(e);
    return false;
  };

  const pay = async () => {
    setPayError(null);
    setPaying(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, customer, address, saveAddress }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.problems?.join(' ') || data.error || 'Checkout failed');
      const result = await openPayment(data.payment, { orderNumber: data.orderNumber, token: data.accessToken });
      if (result === 'redirected') return;
      if (result === 'paid') clear();
      router.push(`/order/${data.orderNumber}?t=${data.accessToken}`);
    } catch (e) {
      setPayError(e instanceof Error ? e.message : String(e));
      setPaying(false);
    }
  };

  const field = (key: string, label: string, value: string, onChange: (v: string) => void, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className="label">{label}</span>
      <input className="field" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${key}-err` : undefined} {...props} />
      {errors[key] && <span id={`${key}-err`} className="mt-1 block text-xs text-red-700">{errors[key]}</span>}
    </label>
  );

  const stepHeader = (n: Step, title: string, summary?: string) => (
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-3 font-display text-xl font-medium">
        <span className={`grid h-7 w-7 place-items-center rounded-full text-xs ${step >= n ? 'bg-charcoal text-paper' : 'bg-stone text-charcoal/60'}`}>{n}</span>
        {title}
      </h2>
      {step > n && (
        <button className="text-sm text-walnut underline-offset-4 hover:underline" onClick={() => setStep(n)}>
          Edit
        </button>
      )}
      {step > n && summary && <span className="sr-only">{summary}</span>}
    </div>
  );

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
      <div className="space-y-6">
        {/* Step 1 — customer */}
        <section className="card p-6 sm:p-8" aria-label="Customer information">
          {stepHeader(1, 'Your details')}
          {step === 1 ? (
            <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (validate('customer')) setStep(2); }}>
              <div className="sm:col-span-2">{field('fullName', 'Full name', customer.fullName, (v) => setCustomer({ ...customer, fullName: v }), { autoComplete: 'name', required: true })}</div>
              {field('email', 'Email', customer.email, (v) => setCustomer({ ...customer, email: v }), { type: 'email', autoComplete: 'email', required: true })}
              {field('phone', 'Mobile number', customer.phone, (v) => setCustomer({ ...customer, phone: v }), { type: 'tel', autoComplete: 'tel', inputMode: 'tel', required: true })}
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                {!user ? (
                  <p className="text-xs text-charcoal/55">
                    Checking out as a guest. <Link href="/account/login?next=/checkout" className="text-walnut underline-offset-4 hover:underline">Sign in</Link> to use saved addresses.
                  </p>
                ) : <span />}
                <button className="btn-primary" type="submit">Continue to shipping</button>
              </div>
            </form>
          ) : (
            <p className="mt-3 text-sm text-charcoal/65">{customer.fullName} · {customer.email} · {customer.phone}</p>
          )}
        </section>

        {/* Step 2 — address */}
        <section className="card p-6 sm:p-8" aria-label="Shipping address">
          {stepHeader(2, 'Shipping address')}
          {step === 2 && (
            <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (validate('address')) setStep(3); }}>
              {addresses.length > 0 && (
                <div className="sm:col-span-2">
                  <span className="label">Saved addresses</span>
                  <div className="flex flex-wrap gap-2">
                    {addresses.map((a) => (
                      <button key={a.id} type="button" className="chip" onClick={() => setAddress({ house: a.house, street: a.street, locality: a.locality, city: a.city, state: a.state, pin: a.pin, country: 'India' })}>
                        {a.house}, {a.city} {a.pin}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {field('house', 'House / Flat number', address.house, (v) => setAddress({ ...address, house: v }), { autoComplete: 'address-line1', required: true })}
              {field('street', 'Street', address.street, (v) => setAddress({ ...address, street: v }), { autoComplete: 'address-line2', required: true })}
              {field('locality', 'Locality', address.locality, (v) => setAddress({ ...address, locality: v }), { autoComplete: 'address-level3' })}
              {field('city', 'City', address.city, (v) => setAddress({ ...address, city: v }), { autoComplete: 'address-level2', required: true })}
              <label className="block">
                <span className="label">State</span>
                <select className="field" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} autoComplete="address-level1" required aria-invalid={!!errors.state}>
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
                {errors.state && <span className="mt-1 block text-xs text-red-700">{errors.state}</span>}
              </label>
              {field('pin', 'PIN code', address.pin, (v) => setAddress({ ...address, pin: v.replace(/\D/g, '').slice(0, 6) }), { autoComplete: 'postal-code', inputMode: 'numeric', required: true })}
              <label className="block">
                <span className="label">Country</span>
                <select className="field" value="India" disabled aria-describedby="country-note">
                  <option>India</option>
                </select>
                <span id="country-note" className="mt-1 block text-xs text-charcoal/50">We currently ship within India.</span>
              </label>
              {user && (
                <label className="flex items-center gap-2 self-end text-sm text-charcoal/70">
                  <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="h-4 w-4 rounded border-stone text-walnut focus:ring-walnut" />
                  Save this address to my account
                </label>
              )}
              <div className="flex justify-end sm:col-span-2">
                <button className="btn-primary" type="submit">Review order</button>
              </div>
            </form>
          )}
          {step > 2 && (
            <p className="mt-3 text-sm text-charcoal/65">
              {address.house}, {address.street}{address.locality ? `, ${address.locality}` : ''}, {address.city}, {address.state} {address.pin}, India
            </p>
          )}
        </section>

        {/* Step 3 — review + pay */}
        <section className="card p-6 sm:p-8" aria-label="Review and pay">
          {stepHeader(3, 'Review and pay')}
          {step === 3 && (
            <div className="mt-6">
              {quote ? (
                <>
                  <PriceBreakdown quote={quote} showSplit />
                  {quote.problems.length > 0 && (
                    <ul className="mt-4 space-y-1 rounded-xl bg-red-50 p-4 text-sm text-red-800">
                      {quote.problems.map((p) => <li key={p}>{p}</li>)}
                    </ul>
                  )}
                  {payError && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{payError}</p>}
                  <button className="btn-primary mt-6 w-full" disabled={!quote.canCheckout || quote.totalPaise == null || paying || loading} onClick={pay}>
                    {paying ? 'Opening secure payment…' : `Pay ${quote.totalPaise != null ? formatINR(quote.totalPaise) : ''}`}
                  </button>
                  <p className="mt-3 text-center text-xs text-charcoal/50">
                    Stock is held for you while you pay. Your order is confirmed only after the payment is verified.
                  </p>
                </>
              ) : (
                <p className="text-sm text-charcoal/60">Calculating your total…</p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card p-6">
          <h2 className="font-display text-lg font-medium">Order summary</h2>
          <ul className="mt-5 space-y-4">
            {(quote?.lines ?? []).map((l) => (
              <li key={l.productId} className="flex items-center gap-4">
                <div className="grid h-16 w-20 place-items-center rounded-xl bg-ivory"><DeviceThumb className="h-10 w-14" /></div>
                <div className="flex-1 text-sm">
                  <p className="font-medium">{l.name}</p>
                  <p className="text-charcoal/55">Qty {l.quantity} · {formatINR(l.unitPricePaise)} + GST each</p>
                </div>
                <span className="text-sm tabular-nums">{formatINR(l.lineTotalPaise)}</span>
              </li>
            ))}
          </ul>
          {quote && <div className="mt-6 border-t border-stone pt-5"><PriceBreakdown quote={quote} showSplit={addressReady} /></div>}
          {quote?.shipping.status === 'needs_address' && <p className="mt-3 text-xs text-charcoal/55">Shipping is calculated after you enter your address.</p>}
        </div>
      </aside>
    </div>
  );
}
