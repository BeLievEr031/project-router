# project-router customizations

This repo is new-api (https://github.com/QuantumNous/new-api, AGPL-3.0) plus our own features.

## Where our code lives
| What | Where |
|---|---|
| Backend features | `projectrouter/` (Go package, entry point `Init`) |
| Database tables | prefix `pr_` (e.g. `pr_announcements`) |
| API routes | `/api/pr/...` |
| Frontend features | `web/src/features/pr-*/` |
| Frontend pages | `web/src/routes/_authenticated/pr/` |
| Credex theme (colors, font, grid background) | `web/src/styles/pr-credex/` |
| Credex home page | `web/src/features/pr-home/` |
| Credex About Us page (`/about-us`) | `web/src/features/pr-about/`, `web/src/routes/about-us.tsx` |
| Static brand files (logo) | `web/public/pr/` |
| Upstream sync helper | `scripts/pr-sync-upstream.sh` |

## Edits to upstream files
Keep these to one-line hooks marked `// CUSTOM`. List them with:

    grep -rn "// CUSTOM" --include=*.go --include=*.ts --include=*.tsx .

Current hooks:
- `web/src/features/dashboard/section-registry.tsx`, `index.tsx`: "User Usage" tab
- `controller/topup.go`: import + `projectrouter.AppendTopUpPayMethods(payMethods)`
- `web/src/features/wallet/hooks/use-payment.ts`, `lib/payment.ts`,
  `components/recharge-form-card.tsx`: Razorpay branches (quote, checkout, show form)
- `router/main.go`: import + `projectrouter.Init(router)`
- `web/src/main.tsx`: import of `styles/pr-credex/theme.css`
- `web/src/routes/index.tsx`: `/` renders `CredexHome` instead of upstream `Home`
- `web/src/hooks/use-top-nav-links.ts`: the "About" nav link opens `/about-us`

## Branding
- Theme: `web/src/styles/pr-credex/theme.css` overrides upstream design tokens
  for the default preset. Change brand colors there.
- Name and logo: on startup, `projectrouter` sets System Name to "Credex" and
  Logo to `/pr/credex-logo.svg` only while they are still upstream's defaults.
  Change them any time in System Settings; your values are kept.
- Home page: `web/src/features/pr-home/`. If System Settings → home page
  content is set, upstream's home page renders that content instead.
- Navigation: on a fresh database, `projectrouter` saves upstream's default
  top navigation with Docs turned off. Re-enable it in System Settings →
  Header navigation if you ever want it back.
- Footer attribution ("© New API ... project contributors") must stay: NOTICE
  (AGPLv3 §7(b) additional terms) and upstream's AGENTS.md require it.
- Font: Instrument Sans (SIL OFL) as a free stand-in for PP Mori.

## Rules
- Never add columns to upstream tables; create a `pr_*` table linked by id instead.
- Keep upstream's new-api / QuantumNous attributions and license notices.
- AGPL-3.0: users of the hosted service must be able to get this modified source.

## Updating from upstream
    git tag --sort=-v:refname | head            # after: git fetch upstream --tags
    scripts/pr-sync-upstream.sh v1.0.0-rc.53

## Razorpay payments

Code: `projectrouter/razorpay*.go`, `model/pr_razorpay_topup.go` (crediting,
reuses upstream's locked transaction), `web/src/features/pr-razorpay/`.

Configure with environment variables (restart after changing):

| Variable | Meaning |
|---|---|
| `RAZORPAY_KEY_ID` | `rzp_test_...` (test) or `rzp_live_...` (live) |
| `RAZORPAY_KEY_SECRET` | API key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Secret you set on the webhook in the Razorpay dashboard |
| `RAZORPAY_UNIT_PRICE` | INR charged per 1 unit of credit (e.g. `85` = ₹85 per $1) |
| `RAZORPAY_MIN_TOPUP` | Minimum units per top-up (default `1`) |

Razorpay appears in Wallet once all four required values are set and the
payment compliance notice is confirmed in System Settings.

Webhook (Razorpay dashboard → Webhooks): URL
`https://<your domain>/api/pr/razorpay/webhook`, events `order.paid` and
`payment.captured`, same secret as `RAZORPAY_WEBHOOK_SECRET`.

Flow: Wallet → order created (`/api/pr/razorpay/order`) → Razorpay Checkout →
`/verify` checks the signature and re-fetches the order; credit happens once
Razorpay reports it paid. The webhook completes orders if the user closes the
tab. Credits are idempotent (row lock + status check), so retries and replays
never double-credit.

## User Usage dashboard tab

Admin-only. Dashboard → User Usage (`/dashboard/user-usage`) lists **all**
users with all-time totals (requests and spend from the users table; tokens,
models and last used from `quota_data`), searchable by username, name or email.
Each row's **View usage** opens `/pr/user-usage/<id>`: a bar chart of spend,
requests or tokens per day or per month over a calendar-picked range, period
totals and a per-model table.

Backend: `projectrouter/usage.go` (`GET /api/pr/usage/users`,
`GET /api/pr/usage/users/:id/series?granularity=day|month&tz_offset=...`).
Buckets follow the viewer's timezone. Verified on SQLite, MySQL 8.0 and
PostgreSQL 16. Frontend: `web/src/features/pr-user-usage/`,
`web/src/routes/_authenticated/pr/user-usage.$userId.tsx`. `quota_data` is
written every `DATA_EXPORT_INTERVAL` minutes (default 5), so the newest
requests appear after that delay.
