# GREYDISP — Technology, thoughtfully displayed.

The storefront for the Greydisp E-Ink Display: an interactive 3D product site with a full store behind it (cart, server-side pricing and GST, stock holds during checkout, Razorpay or Cashfree payments verified on the server, orders, accounts, tracking and an admin dashboard).

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS · Three.js with React Three Fiber and Drei · GSAP · Framer Motion · PostgreSQL (Supabase) · signed-cookie sessions with bcrypt passwords · deployable on Vercel.

## Run it locally

```powershell
npm install
copy .env.example .env.local   # then fill in AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev
```

Without `DATABASE_URL`, development uses an embedded Postgres (PGlite) stored in `./.data`. The schema (`db/schema.sql`) and seed data are applied automatically on first start, including the first admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

Sign in at `/account/login` with the admin account, then open `/admin`.

### Before the first sale

Checkout stays closed — and the site says why — until these are set in the admin. Nothing is assumed on your behalf.

1. **Settings → GST** — the applicable GST rate, seller state (for CGST+SGST vs IGST), GSTIN (tax invoices are only issued once it is set).
2. **Settings → Shipping** — free, flat rate, or location-based rules. Until then the site does not advertise any shipping charge or delivery time.
3. **Inventory** — the real stock count (seeded at 0). An optional low-stock threshold shows customers the real remaining quantity; no fake scarcity.
4. **Product** — price (₹15,000 seeded), description, HSN code, gallery images, verified specifications.
5. **Pages** — About, FAQ, Shipping, Returns, Warranty, Privacy, Terms and Contact are seeded with `[[EDIT: …]]` placeholders, highlighted on the live site until replaced. Warranty, return windows and delivery times are intentionally not invented.
6. **Settings → Business** — legal name, address, support contacts, social links (footer icons only appear for links you set).

## Payments

Set `PAYMENT_PROVIDER` to `razorpay` or `cashfree` and add the keys from `.env.example`. Secrets stay on the server; the browser only ever receives the Razorpay key id or a Cashfree session id.

- Orders are created on the server from the server's price, GST and shipping — never from browser totals.
- A payment is accepted only after server-side verification (Razorpay signature + payment fetch; Cashfree order status). Amount and currency are checked against the order.
- Confirmation is idempotent: a payment id can only confirm an order once, whether it arrives from the return page or a webhook.
- Failed, cancelled and pending outcomes are handled and shown distinctly. Pending orders keep their stock hold and refresh until resolved.
- **Webhooks** (recommended, so orders confirm even if the customer closes the tab):
  - Razorpay: `https://<your-domain>/api/payments/webhook/razorpay`, events `payment.captured`, `payment.failed`, `refund.processed`, secret → `RAZORPAY_WEBHOOK_SECRET`.
  - Cashfree: `https://<your-domain>/api/payments/webhook/cashfree` (signed with your secret key).
- Refunds from the admin call the gateway's refund API.

`PAYMENT_PROVIDER=sandbox` enables a clearly labelled **test-mode simulator** for development (choose paid / pending / failed / cancelled). It is refused when `NODE_ENV=production` or `VERCEL_ENV=production`; a payment cannot be faked on the live store.

## Inventory model

Starting checkout holds the quantity for `reservation_minutes` (Settings, default 15). Available = stock − active holds, computed inside a locked transaction, so two customers cannot buy the last unit. Stock is deducted when payment is verified; holds are released when a payment fails, is cancelled or expires. Cancelling or refunding a paid order can restock it. Every stock change is logged.

## Deploy (Vercel + Supabase)

1. Create a Supabase project. Copy the **Transaction pooler** connection string (port 6543) into `DATABASE_URL`.
2. Run `npm run db:migrate` once with that `DATABASE_URL` (the app also applies the idempotent schema on first connection).
3. Import the repository into Vercel and add the environment variables from `.env.example` (`AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, gateway keys, `RESEND_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_SITE_URL`).
4. After signing in as admin, remove `ADMIN_PASSWORD` from the environment and change the password in your account.
5. Configure the gateway webhook URL above.

The embedded database is refused in production — a real `DATABASE_URL` is required.

## Security

- Sessions are HS256-signed, HTTP-only, `SameSite=Lax` cookies; the user's role is re-read from the database on every request.
- `/admin` is guarded both in `src/proxy.ts` and in every admin page and server action (`requireAdmin`).
- Guest order pages use an unguessable per-order access token; tracking requires the order number plus the email or phone used.
- Login, registration, checkout, contact and tracking are rate-limited.
- No secret is prefixed `NEXT_PUBLIC_`.

## The 3D model

The device is modelled procedurally in `src/components/three/` from the engineering reference (1 scene unit = 10 mm): 185 × 125 × 15 mm walnut body, ~160 × 100 mm E-Ink area, aluminium back plate with four screws, 6 × 6 mm side power button, 8.5 × 3.2 mm USB-C at 62.5 mm, and a 110.5 × 75 × 2.5 mm folding kickstand standing at ~70°. Exploded view shows the PCB (50 × 60 mm) and battery (51 × 56 mm).

> Note: the reference sheet lists a 10 mm bezel, which together with a 160 × 100 mm screen does not add up to 185 × 125 mm. The model keeps the overall dimensions and screen size exactly and derives the bezels from them (12.5 mm sides, 10 mm top, 15 mm bottom where the logo sits). Confirm with the final drawing.

Screen content is drawn on a canvas in `eink.ts` and shown with an E-Ink style full refresh (black → white → image) or partial update. The device is not touch-enabled and is never shown being touched; content changes come from the on-page controls.

Cricket scores in the demo are **sample data**, labelled as such on the screen.

On phones and with "reduce motion" enabled, the 3D scenes use lighter rendering and skip cinematic camera moves.

## Scripts

| Command | |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate` | Apply `db/schema.sql` to `DATABASE_URL` |
