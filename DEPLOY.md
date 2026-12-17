# Deploying GREYDISP — Cloud Run + Firebase Hosting + Aiven Postgres

Live address: **https://greydisp.com** (www redirects to it).

```
visitor ──► Firebase Hosting (greydisp.com, CDN, HTTPS)
               └─► Cloud Run service "greydisp" (asia-south1, Mumbai)
                      └─► Aiven Postgres (Google Cloud asia-south1)  → later: Cloud SQL, same region
```

Run every command in PowerShell from this folder:
`cd "C:\Users\Sakshi Gupta\Downloads\greydisp_website"`

---

## 0. One-time tools
1. Install the Google Cloud CLI: https://cloud.google.com/sdk/docs/install — then `gcloud init` and pick your GCP project.
2. Install the Firebase CLI: `npm install -g firebase-tools`, then `firebase login`.
3. Check the build works locally: `npm install` then `npm run build`.

## 1. Database (Aiven, for the prototype)
1. Aiven console → your PostgreSQL service. If it isn't already there, move it to **Google Cloud, asia-south1 (Mumbai)**
   (Service settings → Cloud and network → Migrate). If the free plan doesn't offer Mumbai, choose the nearest region offered
   and use that same region for Cloud Run in steps 3–4.
2. Overview → copy the **Service URI** (`postgres://avnadmin:...@...aivencloud.com:PORT/defaultdb?sslmode=require`).
3. Create the tables:
   ```powershell
   $env:DATABASE_URL="postgres://avnadmin:PASSWORD@pg-xxxx.aivencloud.com:PORT/defaultdb?sslmode=require"
   npm run db:migrate
   ```
   Expect `Schema applied.`
4. Free Aiven services power off when idle. If the site shows a database error, open the Aiven console and power the service on.

## 2. Secrets file
1. Copy `env.example.yaml` to `env.yaml` (it is git-ignored and never uploaded).
2. Fill in `DATABASE_URL` (from step 1), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (10+ chars), and a new `AUTH_SECRET`:
   `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
3. Leave `PAYMENT_PROVIDER` empty until the gateway is ready. Checkout shows as closed until then.

## 3. Cloud Run (the app)
```powershell
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud run deploy greydisp --source . --region asia-south1 --allow-unauthenticated `
  --env-vars-file env.yaml --memory 1Gi --cpu 1 --min-instances 0 --max-instances 3
```
- The first build takes about 5–10 minutes. It ends with a `https://greydisp-....run.app` URL. Open it to check the site works.
- `--min-instances 0` keeps it free. After a quiet spell, the first visitor waits a few seconds while it starts.
- `--max-instances 3` caps the cost if traffic spikes.
- Re-run the same command to deploy every later change.

## 4. Firebase Hosting (domain + CDN)
1. https://console.firebase.google.com → **Add project** → choose your **existing GCP project**.
2. In this folder:
   ```powershell
   firebase use --add          # pick the same project
   firebase deploy --only hosting
   ```
   The site now also works at `https://<project-id>.web.app`.
3. Firebase console → Hosting → **Add custom domain** → `greydisp.com`. Then add `www.greydisp.com` set to **redirect** to `greydisp.com`.
4. Add the DNS records Firebase shows (TXT for verification, then A records) at your domain registrar. Delete any old A or CNAME records for `@` and `www`.
5. Wait for "Connected". The HTTPS certificate is automatic and can take up to 24 hours.

## 5. First login and admin setup
1. Go to https://greydisp.com/account/login and sign in as the admin.
2. Change the password under Account. Then delete the `ADMIN_PASSWORD` line from `env.yaml` and re-run the step 3 deploy command.
3. In `/admin`: set GST, Shipping, Business details, Inventory, the Product, and replace every `[[EDIT: …]]` in Pages.
4. Upload a product image larger than 1 MB to check uploads work.

## 6. Payments (later)
1. Add `PAYMENT_PROVIDER: "razorpay"` and the `RAZORPAY_*` keys to `env.yaml`. Re-run the step 3 deploy command.
2. Razorpay webhook: `https://greydisp.com/api/payments/webhook/razorpay`, with events `payment.captured`, `payment.failed`, `refund.processed`.
3. Place one small real order and refund it from the admin.

## 7. Keep costs safe
- GCP console → Billing → **Budgets & alerts** → create a ₹500/month alert.
- Aiven free plan: 1 GB storage, powers off when idle. For launch, move to Cloud SQL in asia-south1: `pg_dump` from Aiven,
  restore into Cloud SQL, change `DATABASE_URL`, redeploy. The app creates any missing tables itself.
- Compress product images before uploading. They are stored in the database.

## Troubleshooting
- **`firebase deploy` rejects the region:** change `"region"` in `firebase.json` and `--region` in step 3 to `asia-southeast1` (Singapore), redeploy both.
- **Can't stay logged in:** the session cookie must be named `__session` (already set in `src/lib/session-token.ts`). Firebase drops all other cookies.
- **Form or login says "invalid origin":** check that `allowedOrigins` in `next.config.mjs` includes the domain you are visiting.
- **500 error on the first load:** check Cloud Run → greydisp → Logs. This is usually a wrong `DATABASE_URL` or missing `AUTH_SECRET`.
