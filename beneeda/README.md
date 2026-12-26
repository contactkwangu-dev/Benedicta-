# Be.Needa — V5 storefront completion

This update is built on the supplied V5 project. The original logo, photos, colours, brand copy, React/Vite structure, Supabase client, cart, wishlist, account, newsletter signup and photo manager are retained.

## Added in this update

- Search overlay: clicking the search icon opens an active search panel with matching product photos, names and prices. Selecting a result opens its product page.
- Product pages at `/products/<slug>` with description, materials, care, made-to-order indicator, gallery images and Product JSON-LD.
- Clean path URLs and Netlify SPA rewrites, plus a generated `/sitemap.xml` function.
- Shop filters for size, colour, collection and price range; sorting by popularity and price.
- Admin product editing, stock/variant editing, publishing and archiving.
- Admin collection and lookbook management, editable page text, promo codes, testimonials and subscriber CSV export.
- Admin role column and permission-aware Supabase policies, with an activity log for product changes.
- Configurable exchange-rate table and flat shipping fee in Admin settings.
- Customer order lookup without an account using order reference + checkout phone; status steps, tracking number and payment-proof upload.
- Stock restoration when an order is cancelled; order status history and order creation rate limiting in the database.
- Netlify Functions for Paystack initialization and server-side payment verification. Successful Paystack verification can send an order confirmation through Resend.
- Optional Google Analytics loader.

## Database update

Run the SQL migrations in order on the existing Supabase project:

1. `supabase/migrations/001_init.sql`
2. `supabase/migrations/002_images.sql`
3. `supabase/migrations/003_accounts.sql`
4. `supabase/migrations/004_storefront_completion.sql`

**Important:** This migration is additive and intended for the supplied V5 schema. Back up the existing database first. Review the SQL and test it in a staging project before production. Do not run the original 001–003 migrations again if they have already been applied; in that case, run only `004_storefront_completion.sql`.

The first administrator must already exist in `admins`. Existing administrator rows receive the `owner` role by default. Other role values are `manager`, `catalog`, `orders`, `support`, `marketing` and `viewer`. The Admin Team tab assigns a role to an existing Supabase Auth user by UUID.

## Netlify environment variables

Set these in **Netlify → Site configuration → Environment variables**:

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL used by the browser |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/public key used by the browser |
| `SUPABASE_URL` | Server-side Supabase URL |
| `SUPABASE_ANON_KEY` | Public key for the sitemap function |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used by payment functions; never expose it in browser variables |
| `PAYSTACK_SECRET_KEY` | Paystack server secret |
| `RESEND_API_KEY` | Resend server key for payment confirmation email |
| `EMAIL_FROM` | Verified sender, e.g. `Be.Needa <orders@shopbeneeda.com>` |
| `URL` | Production site URL |
| `VITE_GA_MEASUREMENT_ID` | Optional Google Analytics 4 measurement ID |

After changing environment variables, trigger a new Netlify deploy.

## External services still requiring the owner's accounts / credentials

- **Paystack:** create and verify the merchant account, configure the NGN settlement details, and add the secret key in Netlify. This project does not contain live payment credentials.
- **Resend:** verify the sending domain and DNS records, then set the Resend key and `EMAIL_FROM`. Supabase Auth SMTP still needs to be configured separately in Supabase Auth settings for account verification and password-reset emails.
- **Domain:** purchase/own `shopbeneeda.com`, connect it in Netlify, and confirm DNS/TLS. The project cannot purchase or attach a domain for you.
- **Google Analytics / Search Console:** create the measurement property and verify domain ownership; then set the measurement ID and complete Search Console verification.
- **Flutterwave:** not wired in this update; Paystack is the payment provider scaffolded here.
- **Variable delivery pricing:** the current admin control is a single configurable flat NGN delivery fee, not a zone/weight-based tariff engine.
- **Newsletter campaigns:** subscriber signup and CSV export are present; automated newsletter campaign sending still requires a mailing-list provider and campaign workflow.
- **Legal policies:** existing policy copy remains draft text and needs review/approval by the business owner and legal adviser.

## Verification status

The source archive was updated, but a production deployment, live Supabase migration, live payment, email delivery, DNS, Analytics and Search Console verification have **not** been performed. The local dependency installation/build attempt timed out in this environment, so do not treat this package as a passed production test. Test in a staging Netlify site and Supabase project before switching production traffic.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

The project uses Vite. `netlify.toml` routes product paths and the sitemap endpoint to the correct SPA/function handlers.
