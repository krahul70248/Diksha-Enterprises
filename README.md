# Diksha Enterprises — The Finishing Market

A public, mobile-responsive single-store e-commerce catalog and order-request platform for Diksha Enterprises, Kunauli, Bihar.

## Live site
https://diksha-enterprises.krahul70248.workers.dev/

[Original store and owner dashboard](https://diksha-enterprises-kunauli.rahul-kumar-5568.chatgpt.site/)

## Features
- Search suggestions, department and price filters, sorting, wishlist, recently viewed products and comparison.
- Product details, quantity, cart, direct Buy Now, order-request checkout and reference-based tracking.
- Owner-only inventory dashboard: actual photo upload, stock, pricing and order status updates.
- Cloudflare Worker API with D1 persistence. Public pages don't require sign-in; admin access requires the configured owner identity.
- Responsive UI, generated WebP reference photos and clear illustrative price labels.

## Run / build
Requires Node.js 22.13+ (Node.js 24 recommended). No npm dependencies.
```sh
npm test
```
The build embeds the frontend and compressed image assets into `dist/server/index.js`. The Worker expects a D1 database binding named `DB`; apply `drizzle/0000_store.sql` before use. The hosted Sites environment provisions the database. Configure `OWNER_EMAIL` as a server-only runtime secret using the owner account. The included admin authentication relies on trusted hosting-provided identity headers; do not deploy the admin API on another host without implementing equivalent verified authentication.

## Catalog and commerce limitations
There are 28 reference designs with synthetic product photography and illustrative per-unit prices, not verified store offerings. The owner must enter actual inventory and verify prices before fulfilling orders. A submitted order is a request pending acceptance, not a paid invoice. The store confirms shipping, payment and return conditions. Payment processing and courier integration are not enabled. No credentials, customer records, or database exports are included in this repository.

## Source
- `web/index.html`: storefront UI
- `web/admin.html`: owner dashboard
- `web/catalog.json`: illustrative catalog
- `web/reference/`: generated reference images
- `worker/index.js`: APIs and server-side authorization
- `drizzle/`: schema migrations
- `scripts/`: dependency-free build and tests

Business owner: Rahul Kumar.

## Version 7 reliability and marketplace update
- Department-first homepage, curated product collection, three switchable hero collections, expanded product detail view and shareable product links.
- Checkout request keys prevent duplicate order records when a customer retries the same submission.
- Apply all files in `drizzle/` in order, including the Version 7 idempotency migration. The migration preserves existing order records.
- Run `node scripts/build.mjs && node scripts/load-test.mjs` using Node.js 24+ for the isolated 100-shopper simulation. It exercises the actual Worker against an in-memory SQLite adapter, including quote/price paths, concurrent duplicate retries, tracking, validation, and admin access protection. It does not send traffic to the live shop or create live orders. Results are saved in `docs/load-test-results.json`.

## Repository setup
This repository contains the portable source for the live Version 7 release. Replace the placeholder Site project ID in the hosting manifest with your own project ID when deploying through Sites. Production runtime secrets and live D1 records are deliberately not exported.

### India-wide checkout
Delivery inquiries capture city, state, PIN and optional address; owner dashboard displays these details privately. Device-local recent references do not store phone numbers. The 1,000-shopper local test spans 17 city/state scenarios; 8,050 request assertions passed, including 1,000 matching retries and 1,000 unique orders. See [recorded results](docs/load-test-results.json). No live shipping or payment is implied.

### Owner order center and discoverability
Search by name, phone, reference or city, filter status, view counts and paginate through all order requests. Product links have share metadata; sample details are noindex, verified inventory links appear in the sitemap. Hindi and typo-tolerant search prioritizes relevant names. Search-engine indexing itself is not guaranteed.

Version 10 adds a brand icon and HEAD support, and validates malformed tracking payloads. Live payments and shipping remain disabled until verified merchant accounts and real inventory are available.


Version 11: original owner photos, historical assortment gallery and Google Search Console verification. Market prices are estimates, not verified shop prices.


## Version 12 fulfillment
Protected manual fulfillment records allow store staff to confirm a total, record externally verified receipt or COD agreement, and record courier/AWB. Apply the 0003 migration. BharatPe Business and Shiprocket are preferred providers; account activation and integration are not yet complete. No online payment or automatic booking is represented as active.

## Version 13 BharatPe
The owner-supplied QR is displayed only for an owner-confirmed payable order after reference + phone verification. Manual reconciliation only. The merchant image is intentionally excluded from this public source export; owners can install a verified QR at web/payment/merchant.webp before building. No QR is shown if the file is absent.

## Version 14 payment reconciliation
Apply migration 0004. Customer UPI reference submission is a claim only; verify actual receipt, amount and reference in the merchant account. A verified reference may not be reused for another order. No automatic gateway verification.

## Independent public HTTPS gateway

The GitHub-linked Cloudflare Worker at `diksha-enterprises.krahul70248.workers.dev` serves the existing storefront through `deploy/cloudflare-public.mjs`. It forwards only a strict allowlist of public catalog, image, order-request, tracking and payment-reference routes to the existing data store. Owner sign-in stays on the original host; private admin APIs, identity headers, cookies and authorization headers are not forwarded. This is a public access gateway, not an independent database or owner-auth migration. Browser-local carts and recent references are origin-specific. `node deploy/cloudflare-public.test.mjs` is the pre-deploy regression command. Homepage, 28-design catalog API, lace search, cart and checkout screen were verified on the new HTTPS origin; no live order or payment was submitted. Live merchant/courier and notification readiness is unchanged.
