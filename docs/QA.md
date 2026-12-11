# Diksha Enterprises — Version 7 QA

## Scope
A controlled 100-shopper concurrent simulation of the actual Worker code and its SQL migrations, using a local in-memory SQLite adapter. Synthetic names, phone numbers and one synthetic priced product are used only in the test. No test traffic or synthetic customer rows are sent to the public website.

## Result
- 100 shopper flows, 805 API requests with expected responses, zero unexpected failures.
- 100 successful unique order requests; 100 simultaneous retries returned the same reference rather than creating duplicate records.
- 100 valid order-reference/phone lookups succeeded; 100 wrong-phone lookups were rejected.
- Changed payload using the same key was rejected, preventing an ambiguous retry.
- Unauthorized admin reads and cross-origin order submission were rejected.
- Catalog and image retrieval passed for each shopper.
- Unit tests also passed for 28 images, cart state, product comparison, recently viewed, search suggestions and Buy Now.

The local latency measurements are reported in `load-test-results.json`; they measure this test adapter, not production latency. The simulation is not a browser test, distributed load test, payment test, or evidence of 100 actual users. Final purchase still requires verified store inventory, payment and shipping setup.

## Version 8 — India-wide checkout simulation
1,000 concurrent synthetic shoppers across 17 city/state scenarios exercised catalog, photos, order creation/retry, tracking and unauthorized admin access. All 8,007 expected HTTP responses passed; 1,000 unique local order records and 333 delivery requests. No production traffic or customer records were used. These local timings are not a production capacity guarantee. Delivery city, state and PIN are validated; shipping availability and price require merchant confirmation.

## Version 9
Local 1,000-shopper simulation: 8,050 expected HTTP responses passed, 40 owner pages returned all 1,000 unique synthetic requests; search and status filters, unauthorized endpoint rejection, sitemap inclusion of actual inventory only, product share URLs, spelling tolerance and Hindi search checked. No real shoppers or live load claimed.

## Version 10
Verified browser checkout, quantity subtotal, wishlist, typo search and delivery-state selection without creating test orders in production. Added favicon, successful HEAD responses, malformed tracking request rejection and safe metadata substitution. The 1,000-shopper local simulation passed again. Actual inventory, merchant gateway, courier, Search Console and high-volume production capacity are external dependencies, not verified.

## Version 11
Five owner-uploaded historical product collection photographs were retrieved from the exact Google Maps listing (place ChIJA_aGEAz57jkRBNtZbl6az2o). They are separate from illustrative SKU designs and explicitly not live stock. Each collection opens a specific quote inquiry. Google Search Console URL-prefix property meta tag is installed. Verification and indexing status are checked separately in Search Console.

## Version 12
Manual fulfillment: owner-only final confirmed order total, payment state and paired courier/AWB fields; verified payment total is locked; customer sees records after reference+phone verification. Local 1,000-shopper simulation tested seven fulfillment flows, 8,057 checks, no actual merchant transaction or courier booking.

Version 13: scanned the original QR locally, matched recipient and printed VPA; tested conditional payable QR response and absence after verified receipt. No payment transaction performed.

Version 14: Local simulation tests invalid references, wrong phone, submission, locked verified reference and duplicate verified UPI reference across two orders. No funds received or sent.

V15: Four shipping-rate checks added: owner authorization, PIN validation, missing credentials, and mocked courier response. No real Shiprocket request was sent.

V16: alert journal, owner-only poll, duplicate provider-send protection, missing credentials, failure isolation and privacy checked with mocked provider responses. Real delivery not tested.

V17: signed Gmail Apps Script adapter verified with a mocked endpoint; Google account deployment remains blocked by browser runtime.

V18: responsive owner-only Seller Studio with tabs, real order metrics, compact expandable order cards, test-order labeling, inventory and notification panels. DOM-logic test passed; live browser visual QA unavailable.
