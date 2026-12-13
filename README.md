# The Velvet Bow

Website and owner dashboard for The Velvet Bow, curated signature hampers made to order in Chennai.
Built for phones first: customers order on their phones, and the owner runs everything from hers.

**Stack:** Next.js 15 (App Router) · Supabase (Postgres + Auth) · Razorpay payment links · WhatsApp Cloud API · Resend email · Vercel

## How an order flows

1. **Request.** The customer picks a signature hamper or builds their own (items drop into an animated basket), chooses a date at least 7 days away, and sends a request. Nothing is charged.
2. **Accept or decline.** The owner has 48 hours. Declining sends a kind "fully booked" message. Unanswered requests expire automatically.
3. **Pay.** Accepting sends a Razorpay payment link on WhatsApp, due 7 days before delivery (the prep day). Unpaid orders are released on the due date.
4. **Prepping.** On the prep day (or straight away if paid late), the order moves to Prepping and its basket and contents are added to the shopping list.
5. **Arranging → On the way → Delivered.** Each tap sends a WhatsApp update. While arranging, the customer can request changes; extras are charged with a separate link.
6. **Feedback.** After delivery the customer rates 1–5 by replying on WhatsApp or on the tracking page. Ratings of 3 or below are flagged.

Cancellation: free before paying; full refund if paid before prepping; 75% refund or 100% store credit while prepping; no cancellation from arranging on. Percentages live in the `settings` table.

Phone and rush orders are entered by the owner from **More → Phone or rush order**. They skip the request step, allow any date, and take either a payment link or "already paid".

## Project layout

```
src/app/                 customer site: home, hampers/[slug], build, request, track/[token], policies
src/app/admin/           owner dashboard (requests, orders, shopping, items, offers, month, feedback, settings)
src/app/api/webhooks/    Razorpay and WhatsApp webhooks (signature-checked)
src/app/api/cron/hourly  expiries, prep-day moves, payment reminders
src/lib/orders.ts        all order rules: request, accept, stages, payments, cancel, refunds, phone orders
src/lib/pricing.ts       pure rules (capacity, offers, cancellation terms), unit-tested
supabase/migrations/     schema, app functions, starting catalogue
```

## Security

- **No secrets in the browser.** Only the Supabase URL and anon key are public (`NEXT_PUBLIC_*`). Everything else is read through `src/lib/env.ts`, which imports `server-only`, so the build fails if a client component touches it.
- **Row-level security on every table.** The public can read the active catalogue and nothing else. Customers never query tables: the server looks up their order by an unguessable tracking token.
- **Owner access** needs a Supabase login, a row in `owners`, and two-step sign-in once she turns it on (Settings). Every owner page and action re-checks this.
- **Webhooks** are rejected unless the HMAC signature matches, and each event is processed once.
- **Payments** happen on Razorpay's hosted page. Amounts are always computed on the server.
- Security headers (CSP, frame blocking, HSTS) are set in `next.config.ts`.

## Setting up

### 1. Supabase
1. Create a project (region: Mumbai).
2. Run the three files in `supabase/migrations/` in order (SQL editor, or `supabase db push`).
3. **Authentication → Providers → Email:** turn **off** "Allow new users to sign up".
4. **Authentication → Users → Add user:** create the owner's login (email + password).
5. Make her an owner (SQL editor):
   ```sql
   insert into owners (user_id, name) select id, 'Owner' from auth.users where email = 'her@email.com';
   ```
6. Check `delivery_areas`: it starts with pincodes 600001–600130. Switch off any she doesn't cover, and add any she does.

### 2. Razorpay
1. Complete account activation (needs the published policies at `/policies` and a live site).
2. Copy the Key ID and Key Secret into the environment.
3. **Settings → Webhooks:** add `https://YOUR-DOMAIN/api/webhooks/razorpay` with events `payment_link.paid`, `refund.processed`, `refund.failed`, and a secret. Put that secret in `RAZORPAY_WEBHOOK_SECRET`.

### 3. WhatsApp (Meta Cloud API)
Until this is set up, the app runs in **log-only mode**: every message is saved in the `notifications` table, nothing is sent.
1. Create a Meta Business app with WhatsApp, and add the business number.
2. Create these **Utility** templates (language: English), with exactly these names and placeholders:

| Name | Text |
|---|---|
| `vb_request_received` | Hi {{1}}, thank you for your request {{2}} for {{3}}. We read every request ourselves and will confirm within 48 hours. Nothing has been charged yet. Track it here: {{4}} |
| `vb_order_confirmed` | Hi {{1}}, your basket {{2}} is confirmed for {{3}}. Please pay {{4}} by {{5}} so we can begin: {{6}} |
| `vb_order_declined` | Hi {{1}}, we're so sorry, we're fully booked on {{2}} and can't take {{3}}. Nothing was charged. Please choose another date here: {{4}} |
| `vb_payment_received` | Thank you, {{1}}. We've received {{2}} for {{3}}. We begin sourcing your basket on {{4}}. Track it here: {{5}} |
| `vb_prepping` | {{1}}: we've started sourcing the freshest pieces for your basket for {{2}}. |
| `vb_arranging` | {{1}}: your basket is being arranged now. Want to swap or add anything? Tell us here: {{2}} |
| `vb_shipping` | {{1}} is on its way to {{2}}. |
| `vb_delivered` | {{1}} has been delivered. How did we do? Reply with a number from 1 to 5, or rate it here: {{2}} |
| `vb_payment_reminder` | Hi {{1}}, a gentle reminder to pay {{2}} for {{3}} by {{4}} so we can begin: {{5}} |
| `vb_expired_unpaid` | Hi {{1}}, we didn't receive payment for {{2}}, so the date has been released. Nothing was charged. You're welcome to request again: {{3}} |
| `vb_cancelled` | Hi {{1}}, {{2}} has been cancelled. {{3}} |
| `vb_change_payment` | Hi {{1}}, the changes you asked for on {{2}} come to {{3}}. Pay here: {{4}} |
| `vb_owner_new_request` | New request {{1}}: {{2}} for {{3}}. Please respond within {{4}} hours. |

3. Webhook: `https://YOUR-DOMAIN/api/webhooks/whatsapp`, verify token = `WHATSAPP_VERIFY_TOKEN`, subscribe to `messages`.
4. Set `WHATSAPP_TOKEN` (a permanent system-user token), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`.

### 4. Email (Resend)
Verify the sending domain, then set `RESEND_API_KEY` and `EMAIL_FROM`. Without it, emails are logged only.

### 5. Deploy (Vercel)
1. Import the repo, add every variable from `.env.example`.
2. `vercel.json` runs `/api/cron/hourly` every hour. **Vercel's free plan only allows daily cron jobs**; on the free plan, either upgrade, or call the URL hourly from Supabase `pg_cron` or a GitHub Actions schedule with the header `Authorization: Bearer $CRON_SECRET`.

## Running locally

```bash
cp .env.example .env.local   # fill in Supabase values; Razorpay/WhatsApp/Resend can stay empty
npm install
npm run dev
```

Without Razorpay keys (and only outside production), payment links point to `/dev/pay`, which marks the order paid so the whole flow can be tried.

```bash
npm test          # pricing, cancellation, signatures, phone and money rules
npm run typecheck
npm run build
```

## Before launch

- Have the cancellation policy and `/policies` page checked (consumer e-commerce rules and Razorpay both require a clear published policy).
- Confirm FSSAI registration for selling food, and whether GST applies, then add the GSTIN to the bill in `src/lib/email.ts`.
- Replace the starting hamper names, descriptions and contents in the dashboard or `supabase/migrations/…_seed.sql`.
- Photos in `public/images` are her own. Photos showing people are not used; add them only with permission.
