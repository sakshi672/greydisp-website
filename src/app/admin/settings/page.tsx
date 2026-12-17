import { getSetting, getShippingRules } from '@/lib/settings';
import { configuredProviderId, sandboxAllowed } from '@/lib/payments';
import { formatINR, INDIAN_STATES } from '@/lib/money';
import { ActionForm, SubmitButton } from '@/components/ui/ActionForm';
import { addShippingRuleAction, deleteShippingRuleAction, saveBusinessAction, saveShippingAction, saveTaxAction } from '../actions';

export const metadata = { title: 'Settings' };

const paiseToRupees = (p: number | null) => (p == null ? '' : (p / 100).toString());

export default async function AdminSettings() {
  const [tax, shipping, rules, biz, social, checkout] = await Promise.all([
    getSetting('tax'), getSetting('shipping'), getShippingRules(), getSetting('business'), getSetting('social'), getSetting('checkout'),
  ]);
  const provider = configuredProviderId();
  const env = (k: string) => (process.env[k] ? 'set' : 'missing');

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">Settings</h1>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-medium">GST</h2>
          <p className="mt-1 text-xs text-charcoal/55">Prices are shown as “price + GST”. Checkout stays closed until a rate is set.</p>
          <ActionForm action={saveTaxAction} className="mt-4 space-y-4">
            <label className="block"><span className="label">Applicable GST rate (%)</span><input name="gst_rate" defaultValue={tax.gst_rate_bps != null ? String(tax.gst_rate_bps / 100) : ''} placeholder="Confirm with your tax advisor" inputMode="decimal" className="field" /></label>
            <label className="block">
              <span className="label">Seller state (CGST + SGST within this state, IGST elsewhere)</span>
              <select name="seller_state" defaultValue={tax.seller_state ?? ''} className="field"><option value="">Not set (always IGST)</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>
            </label>
            <label className="block"><span className="label">GSTIN (printed on tax invoices)</span><input name="gstin" defaultValue={tax.gstin ?? ''} className="field uppercase" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="gst_on_shipping" defaultChecked={tax.gst_on_shipping} className="rounded border-stone text-walnut" /> Charge GST on shipping</label>
            <SubmitButton>Save GST settings</SubmitButton>
          </ActionForm>
        </section>

        <section className="card p-6">
          <h2 className="font-medium">Shipping</h2>
          <p className="mt-1 text-xs text-charcoal/55">Shown to customers before they pay. Checkout stays closed until a mode is chosen. Do not promise delivery times on the site until confirmed.</p>
          <ActionForm action={saveShippingAction} className="mt-4 space-y-4">
            <fieldset className="space-y-2 text-sm">
              <legend className="label">Mode</legend>
              {[
                ['', 'Not decided (checkout closed)'],
                ['free', 'Free shipping'],
                ['flat', 'Flat rate'],
                ['location', 'Location-based (rules below)'],
              ].map(([v, l]) => (
                <label key={v} className="flex items-center gap-2"><input type="radio" name="mode" value={v} defaultChecked={(shipping.mode ?? '') === v} className="border-stone text-walnut" /> {l}</label>
              ))}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="label">Flat rate (₹)</span><input name="flat" defaultValue={paiseToRupees(shipping.flat_paise)} inputMode="decimal" className="field" /></label>
              <label className="block"><span className="label">Location default (₹, blank = not serviceable)</span><input name="location_default" defaultValue={paiseToRupees(shipping.location_default_paise)} inputMode="decimal" className="field" /></label>
            </div>
            <SubmitButton>Save shipping</SubmitButton>
          </ActionForm>

          <h3 className="mt-8 text-sm font-medium">Location rules</h3>
          <p className="text-xs text-charcoal/55">The longest matching PIN prefix wins, then state, then the default.</p>
          <ul className="mt-3 divide-y divide-stone/70 text-sm">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span>{r.match_type === 'state' ? 'State' : 'PIN starts with'} <strong>{r.match_value}</strong> → {formatINR(r.amount_paise)}</span>
                <form action={deleteShippingRuleAction}><input type="hidden" name="id" value={r.id} /><button className="text-xs text-red-700 hover:underline">Remove</button></form>
              </li>
            ))}
          </ul>
          <ActionForm action={addShippingRuleAction} className="mt-3 grid gap-2 sm:grid-cols-[130px_1fr_110px_auto]">
            <select name="match_type" className="field py-2"><option value="state">State</option><option value="pin_prefix">PIN prefix</option></select>
            <input name="match_value" placeholder="e.g. Maharashtra or 400" className="field py-2" list="states" />
            <datalist id="states">{INDIAN_STATES.map((s) => <option key={s} value={s} />)}</datalist>
            <input name="amount" placeholder="₹" inputMode="decimal" className="field py-2" />
            <SubmitButton className="btn-ghost btn-sm">Add</SubmitButton>
          </ActionForm>
        </section>

        <section className="card p-6">
          <h2 className="font-medium">Payment gateway</h2>
          <p className="mt-1 text-xs text-charcoal/55">Configured with environment variables on the server so secrets never reach the browser or the database.</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Active provider</dt><dd className="font-medium">{provider ?? 'none'}</dd></div>
            <div className="flex justify-between"><dt>RAZORPAY_KEY_ID / SECRET / WEBHOOK_SECRET</dt><dd>{env('RAZORPAY_KEY_ID')} / {env('RAZORPAY_KEY_SECRET')} / {env('RAZORPAY_WEBHOOK_SECRET')}</dd></div>
            <div className="flex justify-between"><dt>CASHFREE_APP_ID / SECRET_KEY</dt><dd>{env('CASHFREE_APP_ID')} / {env('CASHFREE_SECRET_KEY')} ({process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox'})</dd></div>
            <div className="flex justify-between"><dt>Email (RESEND_API_KEY / EMAIL_FROM)</dt><dd>{env('RESEND_API_KEY')} / {env('EMAIL_FROM')}</dd></div>
          </dl>
          {provider === 'sandbox' && sandboxAllowed() && (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Development payment simulator is active. It is automatically disabled in production.</p>
          )}
        </section>

        <section className="card p-6">
          <h2 className="font-medium">Business, social & checkout</h2>
          <ActionForm action={saveBusinessAction} className="mt-4 space-y-3">
            <input name="legal_name" defaultValue={biz.legal_name ?? ''} placeholder="Legal business name" className="field" />
            <textarea name="address" defaultValue={biz.address ?? ''} placeholder="Registered address" rows={2} className="field" />
            <div className="grid gap-3 sm:grid-cols-2">
              <input name="email" defaultValue={biz.email ?? ''} placeholder="Support email" className="field" />
              <input name="phone" defaultValue={biz.phone ?? ''} placeholder="Support phone" className="field" />
            </div>
            <input name="support_hours" defaultValue={biz.support_hours ?? ''} placeholder="Support hours" className="field" />
            <p className="label pt-2">Social links (https://…; blank to hide)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(['instagram', 'x', 'linkedin', 'youtube', 'facebook'] as const).map((k) => (
                <input key={k} name={`social_${k}`} defaultValue={social[k]} placeholder={k} className="field" />
              ))}
            </div>
            <label className="block pt-2"><span className="label">Hold stock during checkout for (minutes)</span><input name="reservation_minutes" defaultValue={checkout.reservation_minutes} inputMode="numeric" className="field" /></label>
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
