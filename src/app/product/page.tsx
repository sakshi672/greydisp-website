import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicProduct } from '@/lib/products';
import { getSetting } from '@/lib/settings';
import { configuredProviderId } from '@/lib/payments';
import { formatINR, formatRate } from '@/lib/money';
import { one } from '@/lib/db';
import { ProductExplorer } from '@/components/three/ProductExplorer';
import { BuyBox } from '@/components/product/BuyBox';
import { ScreenGallery } from '@/components/product/ScreenGallery';
import { LifestyleSection } from '@/components/product/LifestyleSection';
import { Faq } from '@/components/product/Faq';
import { FEATURE_LIST } from '@/components/three/features';

export const metadata: Metadata = { title: 'GREYDISP E-Ink Display' };

export default async function ProductPage() {
  const [product, tax, shipping, faq] = await Promise.all([
    getPublicProduct(),
    getSetting('tax'),
    getSetting('shipping'),
    one<{ body: string }>(`select body from pages where slug = 'faq'`).catch(() => null),
  ]);
  if (!product) notFound();
  const provider = configuredProviderId();

  let shippingNote = 'Shipping charges will be shown before you pay.';
  if (shipping.mode === 'free') shippingNote = 'Free shipping.';
  else if (shipping.mode === 'flat' && shipping.flat_paise != null) shippingNote = `Flat shipping of ${formatINR(shipping.flat_paise)}.`;
  else if (shipping.mode === 'location') shippingNote = 'Shipping is calculated from your delivery address and shown before you pay.';

  const providerName = provider === 'razorpay' ? 'Razorpay' : provider === 'cashfree' ? 'Cashfree' : provider === 'sandbox' ? 'test-mode payment simulator (development only)' : null;
  const gstNote =
    tax.gst_rate_bps != null ? `GST at ${formatRate(tax.gst_rate_bps)} is added at checkout.` : 'GST is charged extra at the applicable rate and shown at checkout.';

  return (
    <div className="bg-paper">
      <section id="explore" className="scroll-mt-20 pb-20 pt-24 lg:pb-28 lg:pt-28">
        <div className="container-gd grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductExplorer standOnSurface canvasClassName="h-[50svh] min-h-[340px] lg:h-[58vh]" />
            {product.images.length > 0 && (
              <div className="mt-6">
                <p className="label">Gallery</p>
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
                  {product.images.map((img) => (
                    <a key={img.id} href={`/api/media/${img.id}`} target="_blank" rel="noopener" className="shrink-0 overflow-hidden rounded-2xl ring-1 ring-stone transition hover:ring-charcoal/40">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/media/${img.id}`} alt={img.alt || product.name} loading="lazy" className="h-28 w-40 object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <p className="eyebrow">GREYDISP</p>
            <h1 className="mt-3 font-display text-4xl font-medium tracking-tight sm:text-5xl">{product.name}</h1>
            <p className="mt-6 leading-relaxed text-charcoal/75">{product.description}</p>

            <div className="mt-10">
              <h2 className="font-display text-xl font-medium">What it shows</h2>
              <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-charcoal/75">
                {FEATURE_LIST.map((f) => (
                  <li key={f.mode} className="flex items-center gap-2.5"><span className="h-px w-3 bg-walnut" />{f.label}</li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-charcoal/45">A non-touchscreen display: it is designed to be looked at, not tapped.</p>
            </div>

            <div id="specifications" className="mt-10 scroll-mt-24">
              <h2 className="font-display text-xl font-medium">Specifications</h2>
              <dl className="mt-4 divide-y divide-stone">
                {product.specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[140px_1fr] gap-4 py-3 text-sm">
                    <dt className="text-charcoal/50">{s.label}</dt>
                    <dd>{s.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-charcoal/45">“How it’s made” on the 3D view shows the five main parts; “360° view” shows the button, USB-C port and kickstand.</p>
            </div>

            {/* price and purchase, at the end */}
            <div id="buy" className="mt-12 scroll-mt-24 rounded-3xl bg-surface p-6 ring-1 ring-stone sm:p-7">
              <p className="eyebrow">Price</p>
              <p className="mt-3 font-display text-3xl">
                {formatINR(product.pricePaise)} <span className="text-xl text-charcoal/55">+ GST</span>
              </p>
              <p className="mt-1 text-sm text-charcoal/55">{gstNote}</p>
              <BuyBox product={product} />
            </div>

            <div className="mt-6 space-y-4 rounded-3xl bg-ivory p-6 text-sm">
              <div>
                <p className="font-medium">Shipping</p>
                <p className="mt-1 text-charcoal/65">{shippingNote}</p>
              </div>
              <div>
                <p className="font-medium">Payment</p>
                <p className="mt-1 text-charcoal/65">
                  {providerName
                    ? `Secure checkout through ${providerName}. Payment methods such as UPI, cards and net banking are offered as enabled by the payment gateway. Your order is confirmed only after the payment is verified.`
                    : 'Online payments are being set up and will open soon.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <ScreenGallery />
      <LifestyleSection />
      {faq?.body && <Faq body={faq.body} />}
    </div>
  );
}
