import bcrypt from 'bcryptjs';
import type { Queryable } from './db';

/** Placeholders are wrapped in [[ ]] so they are easy to find and replace from Admin → Pages. */
export const PRODUCT_ID = 'greydisp-eink';

const PRODUCT_DESCRIPTION =
  'An elegant, non-touchscreen E-Ink Display that brings together world clocks, flip clocks, cricket scores, photographs, wallpapers and personalised messages in one beautifully designed device.';

const SPECS = [
  { label: 'Front frame', value: 'Wooden, natural walnut-style finish' },
  { label: 'Display', value: 'Monochrome E-Ink (non-touchscreen)' },
  { label: 'Visible screen area', value: 'Approx. 160 × 100 mm' },
  { label: 'Dimensions', value: '185 × 125 × 15 mm' },
  { label: 'Rear', value: 'Matte black aluminium back plate' },
  { label: 'Connectivity', value: 'USB-C port' },
  { label: 'Controls', value: 'Side power button' },
  { label: 'Stand', value: 'Foldable aluminium kickstand, 110.5 × 75 × 2.5 mm' },
  { label: 'Hinge', value: 'Low-profile friction hinge with magnetic closure' },
  { label: 'Viewing angle', value: 'Approximately 70°' },
];

const PAGES: Record<string, { title: string; body: string }> = {
  about: {
    title: 'About Greydisp',
    body: `## Technology, thoughtfully displayed.
Greydisp is a design-led technology brand. We believe the objects we live with every day should be useful, quiet and beautiful.

Our first product, the Greydisp E-Ink Display, brings time, information, memories and personal expression together on a calm, paper-like screen, framed in natural wood.

## How we design
- Simplicity first: one device, six thoughtful experiences.
- Honest materials: wood, aluminium and E-Ink.
- Calm technology: a non-touchscreen display that informs without demanding attention.

## Our story
[[EDIT: Add the founding story, team and studio location here.]]`,
  },
  contact: {
    title: 'Contact Us',
    body: `We'd love to hear from you. Send us a message using the form and we'll reply by email.

[[EDIT: Business address, phone number and support hours are configured in Admin → Settings → Business.]]`,
  },
  faq: {
    title: 'Frequently Asked Questions',
    body: `## Is the Greydisp display a touchscreen?
No. Greydisp is a non-touchscreen E-Ink display. It is designed to be looked at, not tapped.

## What can it display?
Six experiences: World Clock, Flip Clock, Cricket Score, Photos, Wallpapers and Personalised Messages.

## What are the dimensions?
185 × 125 × 15 mm, with a visible screen area of approximately 160 × 100 mm.

## How does it stand?
A foldable aluminium kickstand on a low-profile friction hinge holds it at approximately 70°. A magnetic catch keeps the stand closed.

## How is it charged?
Through its USB-C port. [[EDIT: Add battery life once verified.]]

## How is the price calculated?
The listed price is ₹15,000 + GST. GST is calculated at the applicable rate and shown separately at checkout, together with any shipping charges, before you pay.

## How do I set content on the display?
[[EDIT: Describe the companion app or configuration method once confirmed.]]`,
  },
  'shipping-policy': {
    title: 'Shipping Policy',
    body: `## Shipping charges
Shipping charges, if any, are calculated from your delivery address and always shown before you pay.

## Delivery timelines
[[EDIT: Delivery timelines will be published once confirmed. We do not promise delivery dates until then.]]

## Serviceable locations
[[EDIT: List the regions you ship to.]]

## Tracking
Once your order ships you can follow it on the Order Tracking page using your order number and email or phone.`,
  },
  returns: {
    title: 'Returns and Refund Policy',
    body: `## Returns
[[EDIT: Return eligibility and the return window have not been decided yet. Add them here.]]

## Refunds
Approved refunds are issued to the original payment method through our payment partner. [[EDIT: Add refund processing timelines.]]

## Damaged or incorrect items
[[EDIT: Describe how customers should report damaged or incorrect items.]]`,
  },
  warranty: {
    title: 'Warranty Information',
    body: `## Warranty coverage
[[EDIT: Warranty duration and coverage have not been confirmed. Add them here once finalised.]]

## How to make a claim
[[EDIT: Describe the claim process and what customers need to provide.]]`,
  },
  privacy: {
    title: 'Privacy Policy',
    body: `## What we collect
To fulfil your order we collect your name, email, phone number and shipping address. Payments are processed by our payment partner; we never see or store your card or bank details.

## How we use it
Only to process and deliver your order, provide support and send order-related emails.

## Your rights
[[EDIT: Add data retention, deletion requests and grievance officer details as required by applicable law.]]

## Contact
[[EDIT: Privacy contact email.]]`,
  },
  terms: {
    title: 'Terms and Conditions',
    body: `## Use of this website
[[EDIT: Add your terms of use.]]

## Orders and pricing
Prices are listed exclusive of GST. GST and shipping are shown separately before payment. An order is confirmed only after successful payment verification.

## Governing law
[[EDIT: Add governing law and jurisdiction.]]`,
  },
};

const DEFAULT_SETTINGS: Record<string, unknown> = {
  tax: { gst_rate_bps: null, gst_on_shipping: false, seller_state: null, gstin: null },
  shipping: { mode: null, flat_paise: null, location_default_paise: null },
  business: { legal_name: null, address: null, email: null, phone: null, support_hours: null },
  social: { instagram: '', x: '', linkedin: '', youtube: '', facebook: '' },
  checkout: { reservation_minutes: 15 },
};

export async function runSeed(db: Queryable) {
  await db.query(
    `insert into products (id, name, short_description, description, price_paise, stock, specs)
     values ($1, $2, $3, $4, $5, 0, $6::jsonb) on conflict (id) do nothing`,
    [
      PRODUCT_ID,
      'Greydisp E-Ink Display',
      'Six experiences. One beautiful display.',
      PRODUCT_DESCRIPTION,
      1500000,
      JSON.stringify(SPECS),
    ],
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.query(`insert into settings (key, value) values ($1, $2::jsonb) on conflict (key) do nothing`, [
      key,
      JSON.stringify(value),
    ]);
  }
  for (const [slug, p] of Object.entries(PAGES)) {
    await db.query(`insert into pages (slug, title, body) values ($1, $2, $3) on conflict (slug) do nothing`, [
      slug,
      p.title,
      p.body,
    ]);
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password && password.length >= 10) {
    const existing = await db.query(`select id from users where email = $1`, [email]);
    if (existing.length === 0) {
      const hash = await bcrypt.hash(password, 12);
      await db.query(`insert into users (email, password_hash, name, role) values ($1, $2, 'Administrator', 'admin')`, [
        email,
        hash,
      ]);
    }
  }
}
