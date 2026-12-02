-- Shahs Legacy — schema v2: catalogue, inventory log, full order lifecycle, notifications queue,
-- AI image studio tables, RLS, RPCs and storage. See docs/IMPLEMENTATION_PLAN.md.
--
-- Remote:  Supabase Dashboard → SQL Editor → paste this file → Run, then paste supabase/seed.sql → Run.
-- Local:   npx supabase db reset   (runs this + seed.sql)

-- =====================================================================
-- 1. Helpers, profiles, admin check
-- =====================================================================
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  phone       text,
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now()
);

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================================
-- 2. Store settings (single row) and couriers
-- =====================================================================
create table public.store_settings (
  id                           boolean primary key default true check (id),
  store_name                   text not null default 'Shahs Legacy',
  store_email                  text,
  store_phone                  text,
  whatsapp_number              text,
  store_address                text,
  receipt_footer               text not null default 'Thank you for choosing Shahs Legacy. We hope you love your fragrance.',
  currency                     text not null default 'PKR',
  timezone                     text not null default 'Asia/Karachi',
  shipping_fee                 numeric(10, 2) not null default 250 check (shipping_fee >= 0),
  free_shipping_over           numeric(10, 2) check (free_shipping_over >= 0),
  cod_enabled                  boolean not null default true,
  card_enabled                 boolean not null default false,
  cod_max_total                numeric(10, 2) check (cod_max_total > 0),
  max_pending_orders_per_phone int not null default 3 check (max_pending_orders_per_phone > 0),
  max_delivery_attempts        int not null default 3 check (max_delivery_attempts > 0),
  return_window_days           int not null default 7 check (return_window_days >= 0),
  low_stock_threshold          int not null default 5 check (low_stock_threshold >= 0),
  ai_monthly_image_cap         int not null default 200 check (ai_monthly_image_cap >= 0),
  updated_at                   timestamptz not null default now()
);
insert into public.store_settings (id) values (true);

create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

create table public.couriers (
  id                    bigint generated always as identity primary key,
  name                  text not null unique,
  tracking_url_template text,          -- e.g. https://courier.example/track?cn={tracking}
  is_active             boolean not null default true,
  sort_order            int not null default 0
);

-- =====================================================================
-- 3. Catalogue
-- =====================================================================
create table public.scent_families (
  id         text primary key,
  name       text not null,
  blurb      text,
  image_url  text,
  sort_order int not null default 0
);

create table public.products (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (length(trim(name)) > 0),
  description text,
  category    text not null default 'unisex' check (category in ('men', 'women', 'unisex')),
  scent       text references public.scent_families (id) on update cascade on delete set null,
  price       numeric(10, 2) not null check (price >= 0),
  size        text,
  rating      numeric(2, 1) not null default 4.5 check (rating between 0 and 5),
  badge       text check (badge in ('Bestseller', 'New', 'Limited')),
  image_url   text,                      -- primary image, kept in sync from product_images
  notes       text[] not null default '{}',
  stock       int not null default 0 check (stock >= 0),   -- only changed via inventory_movements
  is_active   boolean not null default true,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index products_scent_idx on public.products (scent);
create index products_visible_idx on public.products (is_active) where archived_at is null;

create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create function public.product_is_visible(p public.products)
returns boolean
language sql
immutable
as $$
  select p.is_active and p.archived_at is null;
$$;

-- =====================================================================
-- 4. AI image studio (tables first: product_images references jobs)
-- =====================================================================
create table public.ai_style_presets (
  id               text primary key,
  name             text not null,
  description      text,
  prompt_template  text not null,        -- placeholders: {name} {scent} {notes} {category}
  reference_paths  text[] not null default '{}',
  is_active        boolean not null default true,
  sort_order       int not null default 0
);

create table public.ai_image_jobs (
  id            uuid primary key default gen_random_uuid(),
  product_id    bigint,                  -- FK added after products exists (below)
  mode          text not null check (mode in ('ai_scene', 'clean_background')),
  preset_id     text references public.ai_style_presets (id) on delete set null,
  source_path   text not null,           -- ai-drafts bucket
  prompt        text,
  model         text,
  status        text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  outputs       jsonb not null default '[]'::jsonb,   -- [{ path, width, height }]
  error         text,
  image_count   int not null default 0,
  actor_id      uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  finished_at   timestamptz
);
alter table public.ai_image_jobs
  add constraint ai_image_jobs_product_fk foreign key (product_id) references public.products (id) on delete cascade;
create index ai_image_jobs_created_idx on public.ai_image_jobs (created_at desc);

create table public.product_images (
  id           bigint generated always as identity primary key,
  product_id   bigint not null references public.products (id) on delete cascade,
  storage_path text,                     -- null for bundled /images/... assets
  url          text not null,
  alt          text not null default '',
  sort_order   int not null default 0,
  is_primary   boolean not null default false,
  source       text not null default 'upload' check (source in ('upload', 'ai', 'clean')),
  ai_job_id    uuid references public.ai_image_jobs (id) on delete set null,
  width        int,
  height       int,
  created_at   timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);
create unique index product_images_one_primary on public.product_images (product_id) where is_primary;

-- Keep products.image_url = primary image url.
create function public.sync_primary_image()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product bigint := coalesce(new.product_id, old.product_id);
begin
  update public.products p
     set image_url = (
       select i.url from public.product_images i
        where i.product_id = v_product
        order by i.is_primary desc, i.sort_order, i.id
        limit 1
     )
   where p.id = v_product;
  return null;
end;
$$;

create trigger product_images_sync_primary
  after insert or update or delete on public.product_images
  for each row execute function public.sync_primary_image();

-- =====================================================================
-- 5. Orders
-- =====================================================================
create sequence public.order_seq start 480100;

create table public.orders (
  id                text primary key default ('SL-' || nextval('public.order_seq')),
  user_id           uuid references auth.users (id) on delete set null,
  status            text not null default 'pending' check (status in (
                      'pending', 'confirmed', 'packed', 'dispatched', 'out_for_delivery', 'delivered',
                      'delivery_failed', 'returned_to_seller', 'cancelled',
                      'return_requested', 'return_approved', 'returned', 'refunded')),
  payment_method    text not null default 'cod' check (payment_method in ('cod', 'card')),
  payment_status    text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refund_pending', 'refunded', 'failed')),
  customer_name     text not null,
  customer_email    text not null,
  customer_phone    text not null,
  ship_address      text not null,
  ship_city         text not null,
  ship_postal_code  text,
  ship_notes        text,
  currency          text not null default 'PKR',
  subtotal          numeric(10, 2) not null check (subtotal >= 0),
  shipping_fee      numeric(10, 2) not null default 0 check (shipping_fee >= 0),
  total             numeric(10, 2) not null check (total >= 0),
  courier           text,
  tracking_number   text,
  tracking_url      text,
  delivery_attempts int not null default 0,
  confirmed_at      timestamptz,
  dispatched_at     timestamptz,
  delivered_at      timestamptz,
  cancelled_at      timestamptz,
  cancelled_reason  text,
  idempotency_key   uuid unique,
  admin_notes       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_email_idx on public.orders (lower(customer_email));
create index orders_phone_idx on public.orders (customer_phone);

create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id         bigint generated always as identity primary key,
  order_id   text not null references public.orders (id) on delete cascade,
  product_id bigint references public.products (id) on delete set null,
  name       text not null,             -- snapshots so history survives product edits
  price      numeric(10, 2) not null check (price >= 0),
  qty        int not null check (qty > 0),
  line_total numeric(10, 2) generated always as (price * qty) stored,
  size       text,
  image      text,
  slug       text
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_events (
  id                  bigint generated always as identity primary key,
  order_id            text not null references public.orders (id) on delete cascade,
  from_status         text,
  to_status           text,             -- null for plain notes
  note                text,
  meta                jsonb not null default '{}'::jsonb,
  actor_id            uuid references auth.users (id) on delete set null,
  actor_role          text not null check (actor_role in ('customer', 'admin', 'system')),
  visible_to_customer boolean not null default true,
  created_at          timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.refunds (
  id         bigint generated always as identity primary key,
  order_id   text not null references public.orders (id) on delete cascade,
  amount     numeric(10, 2) not null check (amount > 0),
  method     text not null,             -- bank transfer, JazzCash, Easypaisa, card…
  reference  text not null,
  note       text,
  actor_id   uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 6. Inventory log — the only way stock changes
-- =====================================================================
create table public.inventory_movements (
  id         bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  delta      int not null check (delta <> 0),
  reason     text not null check (reason in ('initial', 'manual', 'order', 'cancel', 'rto', 'return')),
  order_id   text references public.orders (id) on delete set null,
  note       text,
  actor_id   uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index inventory_movements_product_idx on public.inventory_movements (product_id, created_at desc);

create function public.apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products set stock = stock + new.delta where id = new.product_id;
  return new;
end;
$$;

create trigger inventory_movements_apply
  after insert on public.inventory_movements
  for each row execute function public.apply_inventory_movement();

-- =====================================================================
-- 7. Notifications queue (sent by an Edge Function — Phase F)
-- =====================================================================
create table public.notifications (
  id         bigint generated always as identity primary key,
  order_id   text references public.orders (id) on delete cascade,
  channel    text not null default 'email' check (channel in ('email')),
  template   text not null,             -- order_pending, order_dispatched, admin_new_order…
  recipient  text not null,
  status     text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  attempts   int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at    timestamptz
);
create index notifications_queue_idx on public.notifications (status, created_at) where status = 'queued';

create function public.enqueue_order_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_store_email text;
begin
  if new.to_status is null or not new.visible_to_customer then
    return new;
  end if;
  select * into v_order from public.orders where id = new.order_id;
  insert into public.notifications (order_id, template, recipient)
  values (new.order_id, 'order_' || new.to_status, v_order.customer_email);

  if new.to_status = 'pending' then
    select store_email into v_store_email from public.store_settings;
    if v_store_email is not null then
      insert into public.notifications (order_id, template, recipient)
      values (new.order_id, 'admin_new_order', v_store_email);
    end if;
  end if;
  return new;
end;
$$;

create trigger order_events_notify
  after insert on public.order_events
  for each row execute function public.enqueue_order_notifications();

-- =====================================================================
-- 8. Customer extras
-- =====================================================================
create table public.wishlists (
  user_id    uuid not null references auth.users (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.addresses (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  label       text,
  full_name   text not null,
  phone       text not null,
  address     text not null,
  city        text not null,
  postal_code text,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

-- =====================================================================
-- 9. Auth hooks: profile on sign-up, link guest orders once the email is confirmed
-- =====================================================================
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;

  if new.email_confirmed_at is not null then
    update public.orders set user_id = new.id
     where user_id is null and lower(customer_email) = lower(new.email);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_user_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.orders set user_id = new.id
   where user_id is null and lower(customer_email) = lower(new.email);
  return new;
end;
$$;

create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_user_confirmed();

-- =====================================================================
-- 10. Order state machine
-- =====================================================================
-- Mirrored in src/lib/orderFlow.js (UI). Keep both in sync; tests cover both.
create function public.order_next_statuses(p_from text)
returns text[]
language sql
immutable
as $$
  select case p_from
    when 'pending'          then array['confirmed', 'cancelled']
    when 'confirmed'        then array['packed', 'cancelled']
    when 'packed'           then array['dispatched', 'cancelled']
    when 'dispatched'       then array['out_for_delivery', 'delivered', 'delivery_failed']
    when 'out_for_delivery' then array['delivered', 'delivery_failed']
    when 'delivery_failed'  then array['out_for_delivery', 'returned_to_seller']
    when 'delivered'        then array['return_requested']
    when 'return_requested' then array['return_approved', 'delivered']
    when 'return_approved'  then array['returned']
    when 'returned'         then array['refunded']
    else array[]::text[]
  end;
$$;

-- Full order as JSON (order + items + customer-visible or all events). Internal helper, not exposed.
create function public.order_json(p_id text, p_include_internal boolean default false)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select to_jsonb(o) - 'idempotency_key' - 'user_id'
           - case when p_include_internal then '' else 'admin_notes' end
         || jsonb_build_object(
              'items', coalesce((
                select jsonb_agg(to_jsonb(i) order by i.id) from public.order_items i where i.order_id = o.id
              ), '[]'::jsonb),
              'events', coalesce((
                select jsonb_agg(to_jsonb(e) - 'actor_id' order by e.created_at, e.id)
                  from public.order_events e
                 where e.order_id = o.id and (p_include_internal or e.visible_to_customer)
              ), '[]'::jsonb)
            )
    from public.orders o
   where o.id = p_id;
$$;

-- Restock every line of an order (cancel / RTO / return).
create function public.restock_order(p_order text, p_reason text, p_actor uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.inventory_movements (product_id, delta, reason, order_id, actor_id, note)
  select i.product_id, i.qty, p_reason, p_order, p_actor, 'Restocked from ' || p_order
    from public.order_items i
   where i.order_id = p_order and i.product_id is not null;
$$;

-- ---------------------------------------------------------------------
-- place_order: buyer checkout (guest or signed-in).
-- p_items:    [{ "product_id": 1, "qty": 2 }, …]   (prices always come from the DB)
-- p_customer: { name, email, phone, address, city, postal_code?, notes? }
-- ---------------------------------------------------------------------
create function public.place_order(
  p_items           jsonb,
  p_customer        jsonb,
  p_payment         text default 'cod',
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s          public.store_settings;
  v_existing text;
  v_lines    jsonb;
  v_line     record;
  v_prod     public.products;
  v_subtotal numeric := 0;
  v_shipping numeric;
  v_order_id text;
  v_name     text := trim(coalesce(p_customer ->> 'name', ''));
  v_email    text := lower(trim(coalesce(p_customer ->> 'email', '')));
  v_phone    text := regexp_replace(coalesce(p_customer ->> 'phone', ''), '[^0-9+]', '', 'g');
  v_address  text := trim(coalesce(p_customer ->> 'address', ''));
  v_city     text := trim(coalesce(p_customer ->> 'city', ''));
begin
  if p_idempotency_key is not null then
    select id into v_existing from public.orders where idempotency_key = p_idempotency_key;
    if found then
      return public.order_json(v_existing);
    end if;
  end if;

  select * into s from public.store_settings;

  -- payment
  if p_payment = 'cod' and not s.cod_enabled then
    raise exception 'Cash on delivery is not available right now.';
  elsif p_payment = 'card' and not s.card_enabled then
    raise exception 'Card payments are not available yet.';
  elsif p_payment not in ('cod', 'card') then
    raise exception 'Unsupported payment method.';
  end if;

  -- customer
  if v_name = '' or v_address = '' or v_city = '' then
    raise exception 'Please fill in your name, address and city.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 10 and 15 then
    raise exception 'Please enter a valid phone number.';
  end if;
  if (select count(*) from public.orders where customer_phone = v_phone and status = 'pending')
     >= s.max_pending_orders_per_phone then
    raise exception 'You already have orders waiting for confirmation. We will contact you shortly.';
  end if;

  -- items
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your bag is empty.';
  end if;

  -- merge duplicate lines: [{ product_id, qty }]
  select jsonb_agg(jsonb_build_object('product_id', pid, 'qty', qty) order by pid) into v_lines
    from (
      select (e ->> 'product_id')::bigint as pid, sum(greatest(coalesce((e ->> 'qty')::int, 1), 1))::int as qty
        from jsonb_array_elements(p_items) e
       group by 1
    ) x;
  if exists (select 1 from jsonb_array_elements(v_lines) l where l ->> 'product_id' is null) then
    raise exception 'Invalid item in your bag.';
  end if;
  if exists (select 1 from jsonb_array_elements(v_lines) l where (l ->> 'qty')::int > 20) then
    raise exception 'You can order at most 20 of one perfume.';
  end if;

  -- lock rows in id order (no deadlocks), check availability + stock
  for v_line in
    select (l ->> 'product_id')::bigint as product_id, (l ->> 'qty')::int as qty
      from jsonb_array_elements(v_lines) l
     order by 1
  loop
    select * into v_prod from public.products where id = v_line.product_id for update;
    if not found or not public.product_is_visible(v_prod) then
      raise exception 'A perfume in your bag is no longer available.';
    end if;
    if v_prod.stock < v_line.qty then
      if v_prod.stock = 0 then
        raise exception '"%" is sold out.', v_prod.name;
      end if;
      raise exception 'Only % left of "%".', v_prod.stock, v_prod.name;
    end if;
    v_subtotal := v_subtotal + v_prod.price * v_line.qty;
  end loop;

  v_shipping := case when s.free_shipping_over is not null and v_subtotal >= s.free_shipping_over then 0 else s.shipping_fee end;

  if p_payment = 'cod' and s.cod_max_total is not null and v_subtotal + v_shipping > s.cod_max_total then
    raise exception 'Cash on delivery is available for orders up to % %.', s.currency, s.cod_max_total;
  end if;

  insert into public.orders (
    user_id, payment_method, customer_name, customer_email, customer_phone,
    ship_address, ship_city, ship_postal_code, ship_notes,
    currency, subtotal, shipping_fee, total, idempotency_key
  ) values (
    auth.uid(), p_payment, v_name, v_email, v_phone,
    v_address, v_city, nullif(trim(p_customer ->> 'postal_code'), ''), nullif(trim(p_customer ->> 'notes'), ''),
    s.currency, v_subtotal, v_shipping, v_subtotal + v_shipping, p_idempotency_key
  )
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, name, price, qty, size, image, slug)
  select v_order_id, p.id, p.name, p.price, (l ->> 'qty')::int, p.size, p.image_url, p.slug
    from jsonb_array_elements(v_lines) l
    join public.products p on p.id = (l ->> 'product_id')::bigint;

  insert into public.inventory_movements (product_id, delta, reason, order_id, actor_id)
  select (l ->> 'product_id')::bigint, -(l ->> 'qty')::int, 'order', v_order_id, auth.uid()
    from jsonb_array_elements(v_lines) l;

  insert into public.order_events (order_id, from_status, to_status, note, actor_id, actor_role)
  values (v_order_id, null, 'pending', 'Order placed', auth.uid(), 'customer');

  return public.order_json(v_order_id);
end;
$$;

-- Guest lookup: order number + email.
create function public.track_order(p_id text, p_email text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.order_json(o.id)
    from public.orders o
   where o.id = upper(trim(p_id)) and lower(o.customer_email) = lower(trim(p_email));
$$;

-- Buyer identity check: signed-in owner, or guest proving email + phone.
create function public.buyer_owns_order(o public.orders, p_email text, p_phone text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(o.user_id = auth.uid(), false)
      or (lower(o.customer_email) = lower(trim(coalesce(p_email, '')))
          and o.customer_phone = regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'));
$$;

create function public.cancel_my_order(p_id text, p_reason text, p_email text default null, p_phone text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or not public.buyer_owns_order(o, p_email, p_phone) then
    raise exception 'Order not found.';
  end if;
  if o.status not in ('pending', 'confirmed') then
    raise exception 'This order can no longer be cancelled online. Please contact us.';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Please tell us why you are cancelling.';
  end if;

  update public.orders
     set status = 'cancelled', cancelled_at = now(), cancelled_reason = trim(p_reason),
         payment_status = case when payment_status = 'paid' then 'refund_pending' else payment_status end
   where id = o.id;
  perform public.restock_order(o.id, 'cancel', auth.uid());
  insert into public.order_events (order_id, from_status, to_status, note, actor_id, actor_role)
  values (o.id, o.status, 'cancelled', 'Cancelled by customer: ' || trim(p_reason), auth.uid(), 'customer');
  return public.order_json(o.id);
end;
$$;

create function public.request_return(p_id text, p_reason text, p_email text default null, p_phone text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  v_window int;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or not public.buyer_owns_order(o, p_email, p_phone) then
    raise exception 'Order not found.';
  end if;
  select return_window_days into v_window from public.store_settings;
  if o.status <> 'delivered' then
    raise exception 'Returns can only be requested for delivered orders.';
  end if;
  if o.delivered_at < now() - make_interval(days => v_window) then
    raise exception 'The % day return window for this order has ended.', v_window;
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Please tell us why you want to return this order.';
  end if;

  update public.orders set status = 'return_requested' where id = o.id;
  insert into public.order_events (order_id, from_status, to_status, note, actor_id, actor_role)
  values (o.id, 'delivered', 'return_requested', trim(p_reason), auth.uid(), 'customer');
  return public.order_json(o.id);
end;
$$;

-- ---------------------------------------------------------------------
-- transition_order: the ONLY way admins change an order's status.
-- p_meta keys by target status:
--   dispatched:          courier (req), tracking_number (req), tracking_url
--   returned_to_seller:  restock boolean (req)
--   returned:            restock boolean (req)
--   refunded:            amount (req), method (req), reference (req)
-- Reason/note is required for: cancelled, delivery_failed, rejecting a return (→ delivered).
-- p_expected_from guards against two admins updating at once.
-- ---------------------------------------------------------------------
create function public.transition_order(
  p_id            text,
  p_to            text,
  p_note          text default null,
  p_meta          jsonb default '{}'::jsonb,
  p_expected_from text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o         public.orders;
  s         public.store_settings;
  v_note    text := nullif(trim(coalesce(p_note, '')), '');
  v_meta    jsonb := coalesce(p_meta, '{}'::jsonb);
  v_url     text;
  v_restock boolean;
begin
  if not public.is_admin() then
    raise exception 'Only admins can update orders.';
  end if;

  select * into o from public.orders where id = p_id for update;
  if not found then
    raise exception 'Order not found.';
  end if;
  if p_expected_from is not null and o.status <> p_expected_from then
    raise exception 'This order was already updated to "%". Please refresh.', o.status;
  end if;
  if not (p_to = any (public.order_next_statuses(o.status))) then
    raise exception 'An order cannot go from "%" to "%".', o.status, p_to;
  end if;

  select * into s from public.store_settings;

  -- required inputs
  if p_to = 'cancelled' and v_note is null then
    raise exception 'A reason is required to cancel an order.';
  end if;
  if p_to = 'delivery_failed' and v_note is null then
    raise exception 'Please record why the delivery failed.';
  end if;
  if o.status = 'return_requested' and p_to = 'delivered' and v_note is null then
    raise exception 'Please give a reason for rejecting the return.';
  end if;
  if p_to = 'dispatched'
     and (coalesce(trim(v_meta ->> 'courier'), '') = '' or coalesce(trim(v_meta ->> 'tracking_number'), '') = '') then
    raise exception 'Courier and tracking number are required to dispatch.';
  end if;
  if p_to in ('returned_to_seller', 'returned') and coalesce(jsonb_typeof(v_meta -> 'restock'), '') <> 'boolean' then
    raise exception 'Please choose whether the items go back into stock.';
  end if;
  if p_to = 'refunded' and (
       coalesce((v_meta ->> 'amount')::numeric, 0) <= 0
       or coalesce(trim(v_meta ->> 'method'), '') = ''
       or coalesce(trim(v_meta ->> 'reference'), '') = '') then
    raise exception 'Refund amount, method and reference are required.';
  end if;
  if p_to = 'refunded' and (v_meta ->> 'amount')::numeric > o.total then
    raise exception 'Refund cannot be more than the order total.';
  end if;
  if o.status = 'delivery_failed' and p_to = 'out_for_delivery' and o.delivery_attempts >= s.max_delivery_attempts then
    raise exception 'Maximum delivery attempts reached — mark the order as returned to seller.';
  end if;

  -- side effects
  case p_to
    when 'confirmed' then
      update public.orders set status = p_to, confirmed_at = now() where id = o.id;

    when 'cancelled' then
      update public.orders
         set status = p_to, cancelled_at = now(), cancelled_reason = v_note,
             payment_status = case when payment_status = 'paid' then 'refund_pending' else payment_status end
       where id = o.id;
      perform public.restock_order(o.id, 'cancel', auth.uid());

    when 'dispatched' then
      select replace(c.tracking_url_template, '{tracking}', trim(v_meta ->> 'tracking_number')) into v_url
        from public.couriers c
       where lower(c.name) = lower(trim(v_meta ->> 'courier')) and c.tracking_url_template is not null;
      update public.orders
         set status = p_to, dispatched_at = now(),
             courier = trim(v_meta ->> 'courier'),
             tracking_number = trim(v_meta ->> 'tracking_number'),
             tracking_url = coalesce(nullif(trim(v_meta ->> 'tracking_url'), ''), v_url)
       where id = o.id;

    when 'delivered' then
      if o.status = 'return_requested' then
        update public.orders set status = p_to where id = o.id;   -- return rejected
      else
        update public.orders
           set status = p_to, delivered_at = now(),
               payment_status = case when payment_method = 'cod' then 'paid' else payment_status end
         where id = o.id;
      end if;

    when 'delivery_failed' then
      update public.orders set status = p_to, delivery_attempts = delivery_attempts + 1 where id = o.id;

    when 'returned_to_seller', 'returned' then
      v_restock := (v_meta ->> 'restock')::boolean;
      update public.orders set status = p_to where id = o.id;
      if v_restock then
        perform public.restock_order(o.id, case when p_to = 'returned' then 'return' else 'rto' end, auth.uid());
      end if;

    when 'refunded' then
      insert into public.refunds (order_id, amount, method, reference, note, actor_id)
      values (o.id, (v_meta ->> 'amount')::numeric, trim(v_meta ->> 'method'), trim(v_meta ->> 'reference'), v_note, auth.uid());
      update public.orders set status = p_to, payment_status = 'refunded' where id = o.id;

    else
      update public.orders set status = p_to where id = o.id;
  end case;

  insert into public.order_events (order_id, from_status, to_status, note, meta, actor_id, actor_role)
  values (o.id, o.status, p_to, v_note, v_meta, auth.uid(), 'admin');

  return public.order_json(o.id, true);
end;
$$;

create function public.add_order_note(p_id text, p_note text, p_visible_to_customer boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can add notes.';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'Note cannot be empty.';
  end if;
  if not exists (select 1 from public.orders where id = p_id) then
    raise exception 'Order not found.';
  end if;
  insert into public.order_events (order_id, note, actor_id, actor_role, visible_to_customer)
  values (p_id, trim(p_note), auth.uid(), 'admin', p_visible_to_customer);
end;
$$;

create function public.update_order_address(p_id text, p_address jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
begin
  if not public.is_admin() then
    raise exception 'Only admins can edit orders.';
  end if;
  select * into o from public.orders where id = p_id for update;
  if not found then
    raise exception 'Order not found.';
  end if;
  if o.status not in ('pending', 'confirmed', 'packed') then
    raise exception 'The address cannot be changed after dispatch.';
  end if;
  if coalesce(trim(p_address ->> 'address'), '') = '' or coalesce(trim(p_address ->> 'city'), '') = '' then
    raise exception 'Address and city are required.';
  end if;

  update public.orders
     set ship_address = trim(p_address ->> 'address'),
         ship_city = trim(p_address ->> 'city'),
         ship_postal_code = nullif(trim(p_address ->> 'postal_code'), ''),
         ship_notes = nullif(trim(p_address ->> 'notes'), ''),
         customer_phone = coalesce(nullif(regexp_replace(coalesce(p_address ->> 'phone', ''), '[^0-9+]', '', 'g'), ''), customer_phone)
   where id = o.id;
  insert into public.order_events (order_id, note, meta, actor_id, actor_role, visible_to_customer)
  values (o.id, 'Shipping address updated', jsonb_build_object('previous', jsonb_build_object(
            'address', o.ship_address, 'city', o.ship_city, 'postal_code', o.ship_postal_code, 'phone', o.customer_phone)),
          auth.uid(), 'admin', false);
  return public.order_json(o.id, true);
end;
$$;

create function public.adjust_stock(p_product bigint, p_delta int, p_note text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock int;
begin
  if not public.is_admin() then
    raise exception 'Only admins can adjust stock.';
  end if;
  if p_delta = 0 then
    raise exception 'Stock change cannot be zero.';
  end if;
  select stock into v_stock from public.products where id = p_product for update;
  if not found then
    raise exception 'Product not found.';
  end if;
  if v_stock + p_delta < 0 then
    raise exception 'Stock cannot go below zero (currently %).', v_stock;
  end if;
  insert into public.inventory_movements (product_id, delta, reason, note, actor_id)
  values (p_product, p_delta, 'manual', nullif(trim(coalesce(p_note, '')), ''), auth.uid());
  return v_stock + p_delta;
end;
$$;

-- =====================================================================
-- 11. Row Level Security
-- =====================================================================
alter table public.profiles            enable row level security;
alter table public.store_settings      enable row level security;
alter table public.couriers            enable row level security;
alter table public.scent_families      enable row level security;
alter table public.products            enable row level security;
alter table public.product_images      enable row level security;
alter table public.ai_style_presets    enable row level security;
alter table public.ai_image_jobs       enable row level security;
alter table public.orders              enable row level security;
alter table public.order_items         enable row level security;
alter table public.order_events        enable row level security;
alter table public.refunds             enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.notifications       enable row level security;
alter table public.wishlists           enable row level security;
alter table public.addresses           enable row level security;

-- profiles
create policy "profiles: read own, admin all" on public.profiles
  for select using (id = (select auth.uid()) or public.is_admin());
create policy "profiles: update own" on public.profiles
  for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- public reference data
create policy "store_settings: public read" on public.store_settings for select using (true);
create policy "store_settings: admin update" on public.store_settings
  for update using (public.is_admin()) with check (public.is_admin());

create policy "scent_families: public read" on public.scent_families for select using (true);
create policy "scent_families: admin write" on public.scent_families
  for all using (public.is_admin()) with check (public.is_admin());

create policy "products: public read visible" on public.products
  for select using ((is_active and archived_at is null) or public.is_admin());
create policy "products: admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

create policy "product_images: public read visible" on public.product_images
  for select using (
    public.is_admin()
    or exists (select 1 from public.products p where p.id = product_id and public.product_is_visible(p))
  );
create policy "product_images: admin write" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());

-- admin-only tables
create policy "couriers: admin" on public.couriers
  for all using (public.is_admin()) with check (public.is_admin());
create policy "ai_style_presets: admin" on public.ai_style_presets
  for all using (public.is_admin()) with check (public.is_admin());
create policy "ai_image_jobs: admin read" on public.ai_image_jobs for select using (public.is_admin());
create policy "refunds: admin read" on public.refunds for select using (public.is_admin());
create policy "inventory_movements: admin read" on public.inventory_movements for select using (public.is_admin());
create policy "notifications: admin read" on public.notifications for select using (public.is_admin());

-- orders: read own or admin; writes only through RPCs (admin_notes column excepted)
create policy "orders: read own, admin all" on public.orders
  for select using (user_id = (select auth.uid()) or public.is_admin());
create policy "orders: admin update notes" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

create policy "order_items: read own, admin all" on public.order_items
  for select using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
  );

create policy "order_events: read own visible, admin all" on public.order_events
  for select using (
    public.is_admin()
    or (visible_to_customer
        and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())))
  );

-- customer-owned
create policy "wishlists: owner" on public.wishlists
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "addresses: owner" on public.addresses
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- =====================================================================
-- 12. Privileges — Supabase grants ALL to anon/authenticated by default; start from zero.
-- =====================================================================
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

-- RLS helpers must be callable by everyone
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.product_is_visible(public.products) to anon, authenticated;

-- public catalogue
grant select on public.store_settings, public.scent_families, public.products, public.product_images to anon, authenticated;

-- signed-in buyers (RLS limits rows)
grant select on public.orders, public.order_items, public.order_events to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant select, insert, update, delete on public.wishlists, public.addresses to authenticated;

-- admin (RLS limits these to role = admin). Stock is not writable directly — use adjust_stock().
grant insert, update, delete on public.scent_families, public.product_images, public.couriers, public.ai_style_presets to authenticated;
grant select on public.couriers, public.ai_style_presets, public.ai_image_jobs, public.refunds,
                public.inventory_movements, public.notifications to authenticated;
grant insert (slug, name, description, category, scent, price, size, rating, badge, notes, is_active)
  on public.products to authenticated;
grant update (slug, name, description, category, scent, price, size, rating, badge, notes, is_active, archived_at)
  on public.products to authenticated;
grant update (shipping_fee, free_shipping_over, cod_enabled, cod_max_total, max_pending_orders_per_phone,
              max_delivery_attempts, return_window_days, low_stock_threshold, ai_monthly_image_cap,
              store_name, store_email, store_phone, whatsapp_number, store_address, receipt_footer)
  on public.store_settings to authenticated;
grant update (admin_notes) on public.orders to authenticated;

-- RPCs
grant execute on function public.place_order(jsonb, jsonb, text, uuid)          to anon, authenticated;
grant execute on function public.track_order(text, text)                        to anon, authenticated;
grant execute on function public.cancel_my_order(text, text, text, text)        to anon, authenticated;
grant execute on function public.request_return(text, text, text, text)         to anon, authenticated;
grant execute on function public.order_next_statuses(text)                      to anon, authenticated;
grant execute on function public.transition_order(text, text, text, jsonb, text) to authenticated;
grant execute on function public.add_order_note(text, text, boolean)            to authenticated;
grant execute on function public.update_order_address(text, jsonb)              to authenticated;
grant execute on function public.adjust_stock(bigint, int, text)                to authenticated;

-- Future tables/functions created by migrations should also start locked down.
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

-- =====================================================================
-- 13. Storage
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true,  5242880,  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('ai-drafts',      'ai-drafts',      false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "product-images: public read" on storage.objects
  for select using (bucket_id = 'product-images');
create policy "product-images: admin insert" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "product-images: admin update" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());
create policy "product-images: admin delete" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());

create policy "ai-drafts: admin all" on storage.objects
  for all using (bucket_id = 'ai-drafts' and public.is_admin())
  with check (bucket_id = 'ai-drafts' and public.is_admin());
