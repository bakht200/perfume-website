# Shahs Legacy — Perfume Website: Project Plan

Stack: **React (JavaScript) + Vite + React Router**, plain CSS with design tokens.
Backend (later): **Supabase** (Postgres, Auth, Storage, RLS).
Design reference: Figma "Bliss Fragrance – Perfume Store Website UI Kit" (light theme, desktop + mobile).

## Pages (from the Figma frame list)

| Route | Page | Status |
|---|---|---|
| `/` | Home | scaffolded |
| `/shop` | Shop (filter + sort) | scaffolded |
| `/product/:slug` | Product detail | scaffolded |
| `/scents` | Scent families | scaffolded |
| `/bag` | Bag / cart | scaffolded |
| `/checkout` | Checkout | scaffolded (no payment) |
| `/order-confirmation` | Order confirmation | scaffolded |
| `/wishlist` | Wishlist | scaffolded |
| `/search?q=` | Search results | scaffolded |
| `/sign-in` | Sign in / sign up | UI only |
| `/account` | Customer account | placeholder |
| `/about` | About | scaffolded |
| `/contact` | Contact | scaffolded |
| `*` | 404 | scaffolded |

## Architecture rules

- **All data goes through `src/services/*`.** Pages never import `src/data/*` directly. Supabase replaces the service bodies later with no page changes.
- Cart and wishlist live in React Context and persist to `localStorage`. Later they sync to Supabase for logged-in users.
- Images live in `public/images/{hero,products,scents,lifestyle,about}` and are referenced by path. `SmartImage` shows a placeholder if a file is missing.
- Design tokens are CSS variables in `src/index.css`. Match them to Figma styles during Phase 2.

## Phases

### Phase 1 — Foundation ✅
- Vite + React + Router, folder structure, tokens, layout (header/footer), routes, mock data service, cart/wishlist context.

### Phase 2 — Figma pixel pass + images (next)
- Pull images from Figma into `public/images/*` (hero, 8 product shots, 5 scent families, lifestyle, about banner, sign-in).
- Extract exact colours, fonts, spacing and radii into tokens.
- Rebuild each page to match the Figma frames: Home first, then Shop, Product, Bag, Checkout.
- Mobile layouts (Figma has mobile frames), then dark theme if wanted.
- Real SVG icons (replace text glyphs), toasts when adding to the bag, a mini-cart drawer.

### Phase 3 — Front-end polish
- Loading skeletons, empty and error states, form validation, accessibility (focus states, aria), SEO titles per page, image optimisation.

> **Phases 4–7 below are superseded by [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)**
> (full order lifecycle, AI image studio, complete admin, automated testing). Kept for history.

### Phase 4 — Supabase setup
- Create the project, add `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), and `src/lib/supabase.js`.
- Tables:
  - `profiles` (id → auth.users, full_name, phone, role `customer|admin`)
  - `products` (id, slug, name, description, price, size, category, scent, notes[], image_url, badge, stock, is_active)
  - `scent_families`
  - `orders` (id, user_id, status, total, shipping_address jsonb, payment_method, created_at)
  - `order_items` (order_id, product_id, qty, unit_price)
  - `wishlists` (user_id, product_id)
  - `addresses`, `reviews` (optional)
- Storage bucket `product-images` (public read, admin write).
- RLS: customers read active products and their own orders, wishlist and addresses. Admins (`profiles.role = 'admin'`) have full access.

### Phase 5 — Customer features (functional)
- Supabase Auth (sign up / in / out, password reset), protected `/account`.
- Account: profile edit, order history, saved addresses.
- Checkout writes `orders` and `order_items`. Wishlist and cart sync for logged-in users.
- Product reviews (optional).

### Phase 6 — Admin panel (`/admin/*`, role-guarded)
- Dashboard (sales, orders, low stock), products CRUD with image upload, scent families, orders (view and change status), customers.

### Phase 7 — Launch
- Payments (Stripe or local gateway), order emails (Supabase Edge Function), analytics, tests (Vitest and Playwright smoke), deploy to Vercel/Netlify with env vars.

## Open decisions
- Payment method(s) at launch (COD only vs card).
- Currency and shipping rules: PKR; free shipping over PKR 10,000, otherwise PKR 250 (matches `supabase/seed.sql`).
- Dark theme in v1 or later.
- Final brand copy, logo, and product list/pricing.
