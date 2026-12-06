# Hotel management

A mobile-first hotel management platform: front desk, rooms, restaurant and billing.

## Stack

- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS v4** with a small in-house UI kit (`src/components/ui`)
- **Prisma** — SQLite in development; switch the datasource to PostgreSQL for production
- **Sonner** toasts, React 19 `useFormStatus` loaders on every submit

## Getting started

```bash
npm install
cp .env.example .env        # then edit .env
npx prisma db push          # create the dev database
node prisma/seed.mjs        # optional: demo data
npm run dev
```

Open http://localhost:3000.

## Modules

- **Today** — live dashboard (arrivals, departures, in-house, rooms, takings, outstanding)
- **Front desk** — bookings, check-in / check-out, date-aware availability (no double-booking)
- **Rooms** — board with housekeeping transitions; manage rooms and room types
- **Restaurant** — predefined menu, orders charged to a guest's folio
- **Billing** — guest invoices, payments, ad-hoc charges, cashier shift
- **Payments** — Paystack / Flutterwave online payments (see below)

## Online payments (Paystack / Flutterwave)

Card details are entered on the gateway's own hosted checkout — never in this app. The app
only creates and verifies transactions server-to-server.

1. Add your **secret keys** to `.env` (use test keys in development):

   ```
   APP_URL="http://localhost:3000"
   PAYSTACK_SECRET_KEY="sk_test_..."
   FLUTTERWAVE_SECRET_KEY="FLWSECK_TEST-..."
   ```

2. In the app, go to **Billing → Payment settings** and toggle a gateway **on**.
   A gateway appears on the guest invoice only when it is both toggled on **and** has a key.

3. On an invoice with a balance, **Pay with Paystack / Flutterwave** sends the guest to the
   gateway. After paying they return to `/api/payments/callback`, which verifies the
   transaction and records the payment.

**Going live:** the gateway must be able to reach `APP_URL` publicly, so a real end-to-end
payment needs a deployed (or tunnelled, e.g. ngrok) URL — it cannot complete against plain
`localhost`. Set `APP_URL` to the public URL and use live keys in production.
