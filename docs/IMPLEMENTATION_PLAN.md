# Shahs Legacy — Implementation Plan (Supabase go-live)

Scope of this plan: **sell ready-made perfumes end to end** — admin posts perfumes (with on-brand AI-assisted
images), buyers order, admin confirms → packs → dispatches → delivers, every exception handled, admin panel complete,
everything covered by automated tests.

**Out of scope for now:** "Create your own" (blend builder + perfume requests). The code stays in the repo but is
hidden behind a feature flag (`VITE_FEATURE_CUSTOM=false`) — nav links, routes, admin "Requests" page, dashboard
cards and the `perfume_requests` RPCs are switched off.

Stack: React + Vite (static, GitHub Pages) · Supabase (Postgres, Auth, Storage, Edge Functions) · Resend (email) ·
AI image model via Edge Function · Vitest + Playwright + pgTAP for tests.

---

## 0. Guiding rules

1. **Database is the source of truth for business rules.** Prices, totals, stock, and status transitions are enforced
   in Postgres (RPCs + RLS), never trusted from the browser.
2. **Pages only call `src/services/*`.** Services switch from `localStorage` to Supabase; pages barely change.
3. **Nothing is deleted that a customer has seen.** Orders are cancelled, products are archived — never hard-deleted.
4. **Every status change is an event** (who, when, from → to, note) — that is the audit log and the customer timeline.
5. **Secrets never reach the browser.** Only `VITE_SUPABASE_URL` + publishable key are bundled. AI / email keys live in
   Supabase Edge Function secrets.

---

## 1. Order lifecycle (the core of this plan)

### 1.1 Order statuses

| Status | Customer sees | Meaning |
|---|---|---|
| `pending` | Order placed | Placed by buyer, waiting for seller to confirm (COD: seller calls/WhatsApps to verify). |
| `confirmed` | Confirmed | Seller accepted the order. |
| `packed` | Being prepared | Packed and ready for courier pickup. |
| `dispatched` | On the way | Handed to courier. **Courier + tracking number required.** |
| `out_for_delivery` | Out for delivery | Optional step — courier is delivering today. |
| `delivered` | Delivered | Customer received it. COD → payment becomes `paid`. |
| `delivery_failed` | Delivery attempt failed | Courier couldn't deliver (unreachable, wrong address, refused). Reason required. |
| `returned_to_seller` | Returned | Parcel came back (RTO) after failed delivery/refusal. Stock decision required. |
| `cancelled` | Cancelled | Cancelled before dispatch by buyer or seller. Reason required. |
| `return_requested` | Return requested | Buyer asked to return within the return window (default 7 days after delivery). |
| `return_approved` | Return approved | Seller accepted; buyer sends it back / courier picks up. |
| `returned` | Returned | Seller received the returned item. Stock decision required. |
| `refunded` | Refunded | Money sent back (manual for COD — bank/JazzCash/Easypaisa reference recorded). |

Customer-facing stepper collapses this to: **Placed → Confirmed → Being prepared → On the way → Delivered**, with
exception states shown as a clear banner (e.g. "Delivery attempt failed — we'll contact you").

### 1.2 State machine

```mermaid
stateDiagram-v2
  [*] --> pending: buyer places order
  pending --> confirmed: admin confirms
  pending --> cancelled: buyer or admin cancels
  confirmed --> packed: admin packs
  confirmed --> cancelled: buyer or admin cancels
  packed --> dispatched: admin dispatches (courier + tracking)
  packed --> cancelled: admin cancels
  dispatched --> out_for_delivery: admin/courier update
  dispatched --> delivered
  dispatched --> delivery_failed
  out_for_delivery --> delivered
  out_for_delivery --> delivery_failed
  delivery_failed --> out_for_delivery: re-attempt (max 3)
  delivery_failed --> returned_to_seller: RTO
  delivered --> return_requested: buyer, within return window
  return_requested --> return_approved: admin approves
  return_requested --> delivered: admin rejects (reason)
  return_approved --> returned: item received back
  returned --> refunded: refund recorded
  cancelled --> [*]
  returned_to_seller --> [*]
  refunded --> [*]
  delivered --> [*]
```

### 1.3 Transition rules (enforced in DB by `transition_order()` RPC)

| From → To | Who | Required input | Side effects |
|---|---|---|---|
| (new) → `pending` | buyer (guest or signed-in) | items, name, phone, email, address, city, payment | Prices from DB, stock reserved (decremented), order number generated, emails to buyer + admin |
| `pending` → `confirmed` | admin | optional note | Email/WhatsApp-ready message to buyer |
| `pending`/`confirmed` → `cancelled` | buyer | reason (select) | Stock restored, email |
| `pending`/`confirmed`/`packed` → `cancelled` | admin | reason (required) | Stock restored, email; card → `refund_pending` |
| `confirmed` → `packed` | admin | — | Packing slip printable |
| `packed` → `dispatched` | admin | courier, tracking number, optional tracking URL | `dispatched_at` set, email with tracking link |
| `dispatched` → `out_for_delivery` | admin | — | Email (optional) |
| `dispatched`/`out_for_delivery` → `delivered` | admin | — | `delivered_at` set; COD → `payment_status = paid`; email + "leave a review" later |
| `dispatched`/`out_for_delivery` → `delivery_failed` | admin | reason (unreachable / wrong address / refused / other) | `delivery_attempts += 1`, email/call buyer |
| `delivery_failed` → `out_for_delivery` | admin | note | Only if `delivery_attempts < 3` |
| `delivery_failed` → `returned_to_seller` | admin | restock? (yes/no) | Stock restored if yes; COD stays unpaid; order closed |
| `delivered` → `return_requested` | buyer | reason, optional photo | Only within `return_window_days` of `delivered_at` |
| `return_requested` → `return_approved` / back to `delivered` | admin | note / rejection reason | Email |
| `return_approved` → `returned` | admin | restock? (yes/no) | Stock restored if yes |
| `returned` → `refunded` | admin | amount, method, reference | `payment_status = refunded`, email |

Anything not in this table is rejected by the database with a readable error. The admin UI shows **only the valid next
actions as buttons** (no free-form status dropdown).

### 1.4 Payment status (separate from order status)

`unpaid` → `paid` → (`refund_pending`) → `refunded`, plus `failed` for cards.

- **COD (launch):** `unpaid` until delivered → `paid`. RTO/cancel → stays `unpaid`, order closed.
- **Card (later phase):** `paid` at checkout via payment gateway webhook; cancel/return → `refund_pending` → `refunded`.

### 1.5 Edge cases covered

| Case | Handling |
|---|---|
| Product went out of stock while in bag | `place_order` locks rows, rejects with "Only N left of X"; bag shows a fix-it message. |
| Price changed while in bag | DB price wins; checkout re-fetches prices and shows "price updated" before placing. |
| Product hidden/archived while in bag | Rejected at checkout; bag flags the item as unavailable. |
| Last unit bought by two people at once | `SELECT … FOR UPDATE` row lock — exactly one succeeds. |
| Double click / refresh on "Place order" | Idempotency key (UUID per checkout attempt) stored on order; repeat returns the same order. |
| Fake / prank COD orders | `pending` → admin confirms by phone first; per-phone rate limit (e.g. 3 pending orders); optional COD max value. |
| Invalid phone / email | Client + DB validation (PK and international formats). |
| Buyer wants address change | Admin can edit address until `dispatched`; change is logged as an event. |
| Buyer wants to cancel after dispatch | Not allowed in UI → "Contact us"; admin handles as refusal → RTO. |
| Courier fails 3 times | Forced to `returned_to_seller`. |
| Item damaged in return | Admin chooses "restock: no" — stock not restored, recorded in inventory log. |
| Guest later creates an account | Orders with the same (verified) email are linked to the account on sign-up. |
| Email provider down | Order still succeeds; notification queued and retried (notifications table with status). |
| Admin deletes a product that has orders | Not allowed → archive instead (order lines keep name/price/image snapshot). |
| Shipping / free-shipping threshold changes | Stored in `store_settings`; old orders keep their charged amounts. |
| Timezones | Stored as `timestamptz`, displayed in store timezone (Asia/Karachi default). |
| Two admins update the same order | Transition checks current status; second one gets "Order was already updated — refresh". |

---

## 2. Data model changes (migration v2)

The current migration (`supabase/migrations/20261202000000_init.sql`) is extended — if it has not been run yet it is
replaced, otherwise a follow-up migration is added.

- **`store_settings`** (single row): currency, shipping_fee, free_shipping_over, cod_enabled, cod_max_total,
  return_window_days, store_email, store_phone, whatsapp_number, timezone, low_stock_threshold.
- **`products`**: add `archived_at`; `image_url` becomes "primary image" (denormalised from gallery).
- **`product_images`**: id, product_id, storage_path, url, alt, sort_order, is_primary, source (`upload`|`ai`),
  ai_job_id, width, height, created_at.
- **`inventory_movements`**: product_id, delta, reason (`order`, `cancel`, `rto`, `return`, `manual`), order_id,
  actor_id, note, created_at. Stock always changes through this table (trigger keeps `products.stock` in sync).
- **`orders`**: replace status list with §1.1; add `payment_status`, `courier`, `tracking_number`, `tracking_url`,
  `delivery_attempts`, `dispatched_at`, `delivered_at`, `cancelled_reason`, `idempotency_key` (unique),
  `customer_phone`/`customer_email` (indexed columns for search & rate-limit), `admin_notes`.
- **`order_events`** (replaces `timeline` jsonb): order_id, from_status, to_status, note, meta jsonb (tracking, refund
  ref…), actor_id, actor_role (`customer`|`admin`|`system`), visible_to_customer, created_at.
- **`refunds`**: order_id, amount, method, reference, actor_id, created_at.
- **`notifications`**: order_id, channel (`email`), template, to, status (`queued`|`sent`|`failed`), attempts, error.
- **`ai_image_jobs`**: product_id, source_path, preset, prompt, model, status, outputs jsonb, cost_estimate, actor_id.
- **`ai_style_presets`**: id, name, prompt_template, reference_paths[], is_active (editable in admin Settings).
- **`couriers`** (simple list): name, tracking_url_template (e.g. `https://…/track?cn={tracking}`), is_active.

RPCs: `place_order`, `cancel_my_order`, `request_return`, `track_order`, `transition_order` (admin),
`update_order_address` (admin), `adjust_stock` (admin), `admin_dashboard_stats`, `admin_list_orders`
(filters + pagination + counts per status).

---

## 3. Product images & AI image studio

### 3.1 Normal upload (always available)

1. Admin drops one or more photos on the product form (gallery, drag to reorder, star = primary).
2. Browser resizes to max 2000 px, converts to **WebP**, enforces 3:4 crop with a crop tool.
3. Upload to Storage `product-images/{product_id}/{uuid}.webp` (admin-only write by RLS), row in `product_images`.
4. Alt text required (prefilled "{name} perfume bottle").
5. Deleting an image removes the file and the row; the primary cannot be removed while the product is live.

### 3.2 AI Studio — on-brand images from a real photo

**Principle: AI restyles the photo, it does not invent the product.** A purely generated bottle would not match what
the buyer receives (misleading + returns). So the admin uploads a quick phone photo of the **real bottle**, and AI
places it into our house style.

Our house style (from the existing catalogue):
3:4 portrait · warm cream background (`#fffcf8` → `#efe4d4`) · soft diffused light from upper-left · gentle contact
shadow · bottle centred, ~60 % of frame height · gold accents · optional 1–2 props taken from the product's notes
(e.g. neroli flower + lemon for a fresh scent, as in *Citrus Bloom*).

**Flow (admin → Products → Edit → "AI Studio"):**
1. Upload phone photo of the bottle (any background).
2. Pick a preset:
   - **Studio Cream** — plain cream backdrop (like *Royal Oud*).
   - **Notes Still-life** — cream backdrop + props generated from the product's notes (like *Citrus Bloom*).
   - **Lifestyle** — marble/vanity/fabric scene for banners and the home page.
3. Click **Generate** → Edge Function `ai-product-image`:
   - verifies caller is admin, checks monthly budget cap,
   - builds the prompt from the preset template + product data (name, scent family, notes),
   - sends the photo **plus 1–2 reference images from our catalogue** to an image-editing model,
   - stores 2–4 variants in `product-images/{product_id}/ai/…`, logs the job.
4. Admin compares variants side by side with the original → **Approve** (adds to gallery) or **Regenerate**.
   Nothing is published automatically.
5. Checklist shown before approve: bottle shape correct · cap/colour correct · label text correct.

**Deterministic fallback — "Clean background":** background removal + composite onto our cream backdrop with a
generated soft shadow. No hallucination risk, cheapest, always consistent. Recommended default for catalogue shots;
AI scenes for hero/lifestyle.

**Model choice:** an image-editing model that accepts reference images and preserves product detail — Google Gemini
image model ("Nano Banana" family) or OpenAI `gpt-image` family. Both cost a few cents per image (confirm current
pricing at build time). The provider sits behind the Edge Function so it can be swapped without UI changes.
Key stored as a Supabase secret (`AI_IMAGE_API_KEY`), never in the browser.

**Guardrails:** admin-only, monthly cap (e.g. 200 images), per-job timeout, prompt + output logged, tests mock the
provider.

---

## 4. Storefront changes (buyer)

- **Auth:** sign up / sign in / sign out / forgot + reset password (Supabase Auth, email confirmation). Guest checkout
  stays allowed.
- **Shop / Product:** read from Supabase, image gallery on product page, out-of-stock state ("Sold out" badge,
  button disabled), low-stock hint ("Only 3 left").
- **Bag:** re-validates against DB on open (price/stock/availability) and shows fix-it messages.
- **Checkout:** saved addresses for signed-in users, phone validation, COD only at launch (card shown as "coming soon"
  or hidden), shipping from `store_settings`, idempotent `place_order`, clear errors.
- **Order confirmation:** order number, summary, "what happens next", link to track.
- **Track order** (`/track`): order number + email → status stepper, courier + tracking link, timeline (customer-visible
  events only). Works for guests.
- **Account:** profile edit, addresses CRUD, order list + order detail (`/account/orders/:id`) with stepper,
  **Cancel order** (pending/confirmed), **Request return** (delivered, within window), wishlist synced to DB.
- **Emails (Resend via Edge Function):** order placed, confirmed, dispatched (tracking), out for delivery, delivered,
  delivery failed, cancelled, return approved/rejected, refunded. Admin gets "new order" email.
- **Hidden for now:** `/custom`, request form, "Create your own" nav and home sections.

---

## 5. Admin panel (complete)

| Area | Features |
|---|---|
| **Access** | Supabase Auth login, `role = admin` guard on every route + RLS, session expiry, sign out, demo credentials removed. |
| **Dashboard** | Revenue (today / 7d / 30d), orders by status, **action queue** (to confirm, to pack, to dispatch, failed deliveries, return requests), low stock, top products, recent orders — from `admin_dashboard_stats`. |
| **Products** | Server-side list with search, filters (category, scent, live/hidden/archived, low stock), sort, pagination; create/edit; gallery upload + AI Studio; stock adjust with reason (inventory log); hide/show; archive/restore; duplicate product; bulk hide/show. |
| **Orders** | Status tabs with counts; search by order no. / name / phone / email; date range; payment filter; pagination; CSV export. Detail: items, totals, customer, address (editable until dispatch), payment status, **next-action buttons** with required-field dialogs (dispatch → courier + tracking), timeline with internal notes vs customer-visible notes, print **packing slip / invoice**. |
| **Customers** | List (orders count, total spent, last order), detail with order history and addresses. |
| **Settings** | Store settings (§2), couriers list, AI style presets + monthly cap, admin users (promote/demote by email), email test send. |
| **Activity log** | All order events + stock movements + settings changes, filterable. |
| **Hidden for now** | Requests page and blend options (feature flag). |

---

## 5b. Receipts, dispatch paperwork and reports

**Status: built** (runs on today's browser-storage orders; the same code reads Supabase orders after Phase D).

### Receipts (goes inside the parcel)
- **Print receipt** button on every order (`/admin/receipts?ids=…`). Customer copy: brand, order no., date, deliver-to
  block, items with prices, subtotal/shipping/total, payment method, courier + tracking if set.
- **Cash on delivery** orders print a boxed **"Please pay Rs X"** so the courier collects the right amount; delivered
  or card orders print **"Paid"**. Delivery note and the return policy line (7 days) are included.
- **Packing slip** variant: same layout without prices, with a "Packed" tick box per item and Packed-by/Checked-by lines.
- **Dispatch-day batch printing:** on the Orders page tick several orders (or "Select orders needing a receipt") and print
  them together. "One per page" or "Save paper" (about two per A4 with a cut line).
- **Mark as printed** → orders show a *Receipt printed* tag so nothing is forgotten (browsers cannot tell if a print job
  really finished, so this is a deliberate one-click confirmation).
- "Save as PDF" in the print dialog gives a digital copy. Print styles hide all admin menus and buttons.
- Store name, address, phone, e-mail and footer text come from `src/lib/store.js` now and from `store_settings`
  (`store_address`, `receipt_footer`, …) once Settings is wired to Supabase (Phase H).

### Reports (`/admin/reports`)
- **Weekly** (Mon–Sun), **Monthly** and **Custom range**, with previous/next arrows and "This week/month".
- 8 headline numbers, each compared with the previous period: orders, net sales, delivered, in progress, average
  order, cancelled/returned (with rate), **COD to collect** (cash with the courier) and **COD collected**.
- Sales-per-day chart, orders by status, top products, cities, payment split, and the orders list.
- **Weekly record and Monthly record**: the last 12 weeks / months in one table, click *Open* to drill into any period.
- **CSV downloads** (orders in the period; weekly/monthly record) — formulas in customer-entered text are neutralised so
  spreadsheets cannot run them. **Print report** produces a clean paper copy.
- Definitions are shown under every report (gross vs net, what "in progress" means, weeks start Monday).
- Logic lives in `src/lib/reports.js` (pure functions, 22 unit tests). Phase H adds an `admin_report` SQL function for
  large order volumes; the page keeps the same shape.

---

## 6. Automated testing

| Layer | Tool | What |
|---|---|---|
| Unit | **Vitest** | Formatters, cart math, status label/step mapping, "allowed next actions" mapping, validators. |
| Database | **pgTAP** (`supabase test db`) | Every RLS policy (anon / customer / other customer / admin), every allowed **and** forbidden transition, stock reserve/restore, idempotency, row-lock race, return window, COD → paid on delivery. |
| Edge Functions | Deno test | AI function (provider mocked): auth check, budget cap, storage writes; email function templates. |
| E2E | **Playwright** (desktop + mobile projects) | See scenarios below. Runs against local Supabase (Docker) seeded fresh per run. |
| Accessibility | `@axe-core/playwright` | Home, shop, product, bag, checkout, account, admin pages — no serious violations. |

**E2E scenarios (each is a test):**
- Buyer: browse → filter → product → add to bag → checkout (guest, COD) → confirmation → track order.
- Buyer: sign up → checkout with saved address → account shows order → cancel while pending → stock restored.
- Buyer: sold-out product cannot be added; stock changes mid-checkout → friendly error.
- Buyer: double-click place order → one order only.
- Admin: login (wrong password, non-admin user blocked, admin OK) → create product with image upload → visible in shop.
- Admin: edit price → bag shows updated price; hide product → disappears from shop; archive product with orders.
- Admin: full happy path pending → confirmed → packed → dispatched (tracking required) → out for delivery → delivered;
  buyer sees each step on track page; COD shows paid.
- Admin: delivery failed ×3 → forced RTO → restock yes/no verified.
- Buyer return within window → admin approve → returned → refunded; return after window blocked.
- Admin cancel with reason → buyer sees cancelled banner.
- Security: customer cannot open `/admin`, cannot read another customer's order (direct API call), cannot call
  `transition_order`.
- AI Studio (mocked provider): generate → approve → image in gallery.

**CI (GitHub Actions):** lint → unit → start local Supabase → `db reset` (migrations + seed) → pgTAP → build →
Playwright (HTML report + traces uploaded on failure) → deploy to GitHub Pages **only if everything is green**.

---

## 7. Phases & acceptance criteria

**Data mode:** the site uses Supabase when the `VITE_SUPABASE_*` keys are set. Without them (or with `VITE_DATA_MODE=demo`, which the browser tests use) it runs on browser storage, and the demo admin sign-in only exists in development.

**Database changes to run, in order:** `20261202000000_init.sql`, `seed.sql`, then `20261203000000_app_wiring.sql` (receipt tracking, privacy of order columns, `my_orders`, `admin_list_orders`, `admin_get_order`, `mark_receipts_printed`).

| # | Phase | Done when |
|---|---|---|
| **A** | **Foundations** — migration v2, seed, feature flag hides Create-your-own, Supabase CLI + local stack, CI secrets, Vitest/Playwright/pgTAP scaffolding. *(built — DB tests pending a local Docker run)* | `npm test` runs; DB resets locally; storefront unchanged visually; custom feature hidden. |
| **B** | **Auth & admin access** — Supabase Auth (buyer + admin), route guards, first admin promoted, demo login removed. *(built — the production build has no demo password; admin sign-in checks `profiles.role`; RLS tests in `03_app_wiring` written, need Docker to run)* | Non-admin blocked from `/admin` (UI + RLS tests pass). |
| **C** | **Catalogue on Supabase** — product services, gallery upload to Storage, stock/archival, admin products complete. *(built — images upload to the `product-images` bucket; stock changes only through `adjust_stock`; delete archives the product; the read queries were checked against the live project)* | Admin can post a perfume with photos; it appears in shop; tests pass. |
| **D** | **Checkout & orders** — `place_order` with idempotency, stock reservation, confirmation, track page, account orders, cancel. *(built — checkout sends one idempotency key per form; account orders come from `my_orders()`; admin lists come from `admin_list_orders()`. Guest tracking is at `/track-order` (order number + email, via `track_order`); customers can cancel before dispatch and request a return inside the return window from their account, via `cancel_my_order` and `request_return`)* | Guest + signed-in orders work; race/double-submit tests pass. |
| **E** | **Fulfilment** — `transition_order`, admin action buttons, dispatch with courier/tracking, failed delivery/RTO, returns/refunds, packing slip, event timeline. *(built for the admin side — the order page offers only the next legal steps from `orderFlow.js`, and `transition_order` enforces the rules: dispatch with courier and tracking, restock choice, refund details, reasons for cancel and failed delivery)* | Every row of §1.3 covered by pgTAP + Playwright. |
| **F** | **Notifications** — Resend Edge Function, templates for every status, queue + retry, admin new-order email. | Emails received in test inbox for each transition. |
| **G** | **AI Studio** — Edge Function, presets, clean-background fallback, budget cap, approve flow. | Admin generates on-brand variants and approves into gallery; mocked tests pass.
  **Built** (needs the provider key): `supabase/functions/ai-product-image` (admin-only, OpenAI or Gemini, monthly cap, private drafts, job log), AI Studio panel on the product editor, 21 unit tests with a mocked provider, demo-mode e2e. Remaining: admin editor for style presets, live test with a real key. |
| **H** | **Admin completion** — dashboard RPC, customers, settings, couriers, activity log, CSV export. | All admin pages read live data; a11y checks pass. |
| **I** | **Launch hardening** — SEO, error tracking, backups check, rotate keys, production smoke test, docs for the seller ("how to process an order"). **Keep "Confirm email" ON in Supabase Auth** — guest orders are linked to accounts by confirmed email. | Full CI green, production smoke checklist passed. |

Later (not in this plan): card payments, WhatsApp notifications, reviews, discount codes, Create-your-own.

---

## 8. Decisions needed (defaults assumed until changed)

| Decision | Default |
|---|---|
| Currency & market | PKR, Pakistan delivery only at launch |
| Payment at launch | Cash on delivery only |
| Couriers | Manual entry from a list (e.g. TCS, Leopards, PostEx, M&P) + tracking link template |
| Return window | 7 days after delivery, unopened items only |
| AI provider & budget | Gemini image model, cap 200 images / month |
| First admin email | _needed_ |
| Email sender | Resend with your domain (needs DNS records) — or Supabase default email for auth only at first |

---

## 9. Turning on the AI studio

1. Get a key. Creating one is free, but **image output is paid on both providers** (checked Dec 2026: Google lists no free tier for any Gemini image model).
   - Google: https://aistudio.google.com/apikey (key starts `AIza`), then enable billing on that project. About US$0.03 per image with the default model `gemini-3.1-flash-lite-image`.
   - OpenAI: https://platform.openai.com/api-keys (key starts `sk-`), prepaid credit. Default model `gpt-image-1` (override with `AI_IMAGE_MODEL`).
2. Put it in `.env` (local, gitignored): `AI_IMAGE_API_KEY=...` plus `SUPABASE_ACCESS_TOKEN=...` (https://supabase.com/dashboard/account/tokens).
   Never use a `VITE_` name: Vite publishes `VITE_` variables in the public website.
3. Run `npm run ai:setup` (use `-- --dry-run` to check first). It sends the AI_* values to Supabase's server-side secrets and deploys the function.
   The function must run on the server because the website is static; `.env` itself is never uploaded anywhere else.
4. Run the service-role grants (`supabase/apply-to-live-project.sql`) once; the function writes job logs with that role.
5. Optional: add `SUPABASE_ACCESS_TOKEN` as a GitHub secret so every push to main redeploys the function.
