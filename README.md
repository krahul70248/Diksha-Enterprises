# Diksha Enterprises

**A storefront for garment accessories in Kunauli, Bihar.** Shoppers can find a trim, compare designs and send a quantity request. The shop reviews availability, pricing and delivery before confirming an order.

[Visit the shop](https://diksha-enterprises.krahul70248.workers.dev/) · [Original shop and owner sign-in](https://diksha-enterprises-kunauli.rahul-kumar-5568.chatgpt.site/) · [Local load test](scripts/load-test.mjs)

[![Diksha Enterprises storefront with departments and bulk enquiry options](docs/screenshots/storefront.jpg)](docs/screenshots/storefront.jpg)

## From search to confirmation

1. Search for **lace**, filter by department or price and compare designs. Reference images illustrate styles. Check the actual design and current price with the shop.
2. Select quantities in the cart or use **Buy Now**. Submit an order request and keep the reference.
3. Track the request with its reference and phone number. The owner reviews stock and updates fulfilment through the protected dashboard.

[![Lace search showing department filters and matching designs](docs/screenshots/search.jpg)](docs/screenshots/search.jpg)

These screenshots come from a local build using the bundled catalogue. No customer order was placed. A submitted payment reference still needs manual verification. Delivery details alone do not book a courier.

## Architecture

```mermaid
flowchart TD
  C["Shopper"] --> P["Public Cloudflare Worker"]
  P --> S["Hosted storefront"]
  S --> A["Store API"]
  O["Owner on original host"] --> I["Verified host identity"]
  I --> D["Admin dashboard"]
  D --> A
  A --> DB["Cloudflare D1"]
  A -. optional .-> E["Order alerts"]
```

The [public gateway](deploy/cloudflare-public.mjs) uses a fixed upstream. Owner access stays on the original host. The [store Worker](worker/index.js) handles the shopping API and persistence. [Wrangler configuration](wrangler.jsonc) describes the public entry point.

| Request | Responsibility |
| --- | --- |
| GET `/api/catalog` | Return the product catalogue used by the storefront. |
| GET `/api/product-image` | Retrieve a product image. |
| POST `/api/orders` | Validate an order request and handle duplicate retries. |
| POST `/api/track` | Look up a request using the reference and phone number. |
| POST `/api/payment-reference` | Record a reference for the shop to verify. |

### Data and access

[SQL migrations](drizzle/) define products, orders, retry protection, delivery and fulfilment fields, payment references and alert records. Request uniqueness and fingerprints protect against accidental re-submission. Keep phone numbers, addresses and payment information out of screenshots and logs.

For a separate store environment, apply migrations 0000 through 0005 in sequence to a fresh D1 database, bind it as `DB` and set `OWNER_EMAIL` as a server-only secret. The host must authenticate the owner and supply trusted identity headers. Keep admin routes disabled on hosts without equivalent verification. [Google Apps Script alerts](integrations/google-order-alerts.gs) require separate configuration.

## Build and test locally

Use Node.js 24. No npm packages are required. From the repository root, run

```sh
npm test
node --test deploy/cloudflare-public.test.mjs
npm run test:load
```

The [build](scripts/build.mjs) embeds the [shop](web/index.html), [owner dashboard](web/admin.html) and assets into `dist/server/index.js`. For a local API exercise, the load script runs the Worker against in-memory SQLite. A static file server alone cannot process checkout.

**Local verification** · The build and gateway checks passed. The isolated run covered 1,000 synthetic shoppers and 8,068 expected outcomes, including validation failures and denied access. This measures behaviour in the test harness. Production capacity and real delivery were outside the test.

The load command rewrites [the results file](docs/load-test-results.json). Earlier runs may have different totals. Review the diff before committing.

## Contributing

Use fictional orders. For a checkout change, test a repeated request, a changed payload and a tracking lookup. For catalogue changes, distinguish reference images from verified stock photos.

## Project history

[Previous README in full](https://github.com/krahul70248/Diksha-Enterprises/blob/92e460462352ce36edf6610f203de714d72488fc/README.md) · [All revisions](https://github.com/krahul70248/Diksha-Enterprises/commits/main/README.md) · [Rahul Kumar](https://github.com/krahul70248)
