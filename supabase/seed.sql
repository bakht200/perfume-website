-- Seed data: store settings, couriers, scent families, the 8 launch perfumes, AI style presets.
-- Prices are PLACEHOLDER PKR values — change them in the admin panel.
-- Remote: run after the migration in the SQL Editor. Local: runs automatically on `supabase db reset`.

update public.store_settings
   set store_name = 'Shahs Legacy',
       store_email = 'hello@shahlegacy.com',
       currency = 'PKR',
       timezone = 'Asia/Karachi',
       shipping_fee = 250,
       free_shipping_over = 10000,
       cod_enabled = true,
       card_enabled = false,
       cod_max_total = 100000,
       return_window_days = 7;

-- Tracking URL templates are left empty on purpose: add the real ones in Admin → Settings → Couriers.
insert into public.couriers (name, sort_order) values
  ('TCS', 1), ('Leopards', 2), ('PostEx', 3), ('M&P', 4), ('Trax', 5), ('Other', 99)
on conflict (name) do nothing;

insert into public.scent_families (id, name, blurb, image_url, sort_order) values
  ('floral',   'Floral',   'Romantic, soft and timeless.',  '/images/scents/floral.jpg',   0),
  ('woody',    'Woody',    'Warm, grounded and elegant.',   '/images/scents/woody.jpg',    1),
  ('oriental', 'Oriental', 'Rich, spicy and sensual.',      '/images/scents/oriental.jpg', 2),
  ('fresh',    'Fresh',    'Light, clean and energising.',  '/images/scents/fresh.jpg',    3),
  ('musk',     'Musk',     'Soft, smooth and addictive.',   '/images/scents/musk.jpg',     4)
on conflict (id) do update
  set name = excluded.name, blurb = excluded.blurb, image_url = excluded.image_url, sort_order = excluded.sort_order;

insert into public.products (slug, name, category, scent, price, size, rating, badge, notes, description) values
  ('royal-oud',        'Royal Oud',        'unisex', 'woody',    12500, '100ml', 4.8, 'Bestseller', array['Oud', 'Amber', 'Saffron'],
   'A deep, resinous signature blend of aged oud wrapped in warm amber and a whisper of saffron.'),
  ('rose-reverie',     'Rose Reverie',     'women',  'floral',    8900, '50ml',  4.7, 'New',        array['Damask Rose', 'Peony', 'Musk'],
   'Fresh-cut damask roses softened by powdery peony and clean white musk.'),
  ('amber-nights',     'Amber Nights',     'men',    'oriental', 11000, '100ml', 4.6, null,         array['Amber', 'Vanilla', 'Tonka Bean'],
   'Sweet, smoky and magnetic — made for evenings that last until morning.'),
  ('citrus-bloom',     'Citrus Bloom',     'women',  'fresh',     7500, '50ml',  4.5, null,         array['Bergamot', 'Neroli', 'White Tea'],
   'Sparkling citrus and orange blossom for effortless daytime freshness.'),
  ('velvet-musk',      'Velvet Musk',      'unisex', 'musk',      9900, '75ml',  4.9, 'Bestseller', array['White Musk', 'Cedar', 'Iris'],
   'A skin-close, velvety musk with creamy cedar and iris powder.'),
  ('midnight-jasmine', 'Midnight Jasmine', 'women',  'floral',    9500, '50ml',  4.4, null,         array['Jasmine', 'Ylang Ylang', 'Sandalwood'],
   'Intoxicating night-blooming jasmine on a creamy sandalwood base.'),
  ('noir-leather',     'Noir Leather',     'men',    'woody',    13500, '100ml', 4.7, 'Limited',    array['Leather', 'Black Pepper', 'Vetiver'],
   'Bold black leather and cracked pepper over earthy vetiver.'),
  ('ocean-mist',       'Ocean Mist',       'unisex', 'fresh',     8000, '75ml',  4.3, null,         array['Sea Salt', 'Driftwood', 'Lavender'],
   'Cool sea air, driftwood and lavender — a clean, airy escape.')
on conflict (slug) do nothing;

-- Bundled images (served from /public/images/products) as each product's primary image.
insert into public.product_images (product_id, url, alt, is_primary, source)
select p.id, '/images/products/' || p.slug || '.jpg', p.name || ' perfume bottle', true, 'upload'
  from public.products p
 where not exists (select 1 from public.product_images i where i.product_id = p.id);

-- Opening stock: 25 of each, logged as an inventory movement.
insert into public.inventory_movements (product_id, delta, reason, note)
select p.id, 25, 'initial', 'Opening stock'
  from public.products p
 where not exists (select 1 from public.inventory_movements m where m.product_id = p.id);

insert into public.ai_style_presets (id, name, description, prompt_template, reference_paths, sort_order) values
  ('studio-cream', 'Studio Cream',
   'Plain warm cream backdrop — the main catalogue look.',
   'Professional luxury e-commerce product photo of the perfume bottle from the input image. Keep the bottle, cap, glass colour, proportions and label EXACTLY as in the input — do not redraw, restyle or add text. Place it centred on a seamless warm cream background (#fffcf8 fading to #efe4d4), soft diffused studio light from the upper left, gentle natural contact shadow, subtle reflections on the glass. Bottle fills about 60% of the frame height. Portrait 3:4. No props, no text, no watermark. Style must match the reference images.',
   array['/images/products/royal-oud.jpg', '/images/products/velvet-musk.jpg'], 0),
  ('notes-still-life', 'Notes Still-life',
   'Cream backdrop with 1–2 props from the perfume''s notes.',
   'Professional luxury e-commerce product photo of the perfume bottle from the input image. Keep the bottle, cap, glass colour, proportions and label EXACTLY as in the input — do not redraw, restyle or add text. Seamless warm cream background (#fffcf8 to #efe4d4), soft diffused light from the upper left, gentle contact shadow. Add at most two small, natural props at the base that represent these notes: {notes}. Props must not cover the bottle. Bottle centred, about 60% of frame height. Portrait 3:4. No text, no watermark. Style must match the reference images.',
   array['/images/products/citrus-bloom.jpg', '/images/products/rose-reverie.jpg'], 1),
  ('lifestyle', 'Lifestyle',
   'Elegant scene for banners and the home page.',
   'Luxury lifestyle photograph featuring the perfume bottle from the input image. Keep the bottle, cap, glass colour, proportions and label EXACTLY as in the input. Setting: warm cream and soft gold palette, marble or linen surface, soft window light, shallow depth of field, mood inspired by a {scent} fragrance with notes of {notes}. Elegant, minimal, premium. No text, no watermark.',
   array['/images/lifestyle/banner-lifestyle.jpg', '/images/hero/hero-1.jpg'], 2)
on conflict (id) do update
  set name = excluded.name, description = excluded.description, prompt_template = excluded.prompt_template,
      reference_paths = excluded.reference_paths, sort_order = excluded.sort_order;
