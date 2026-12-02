-- RLS + privileges: anon, two customers and an admin.
-- Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- ---------- fixtures (as postgres) ----------
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local',  now()),
  ('00000000-0000-0000-0000-0000000000b1', 'buyer@test.local',  now()),
  ('00000000-0000-0000-0000-0000000000c1', 'other@test.local',  now());
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
update public.products set is_active = false where slug = 'ocean-mist';

select is((select count(*)::int from public.profiles where id::text like '00000000-0000-0000-0000-0000000000%'), 3,
  'sign-up trigger creates a profile per user');

-- ---------- anon ----------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is((select count(*)::int from public.products), 7, 'anon sees only live products');
select is((select count(*)::int from public.store_settings), 1, 'anon can read store settings');
select throws_ok('select * from public.orders', '42501', null, 'anon cannot read orders');
select throws_ok('select * from public.couriers', '42501', null, 'anon cannot read couriers');
select throws_ok('select * from public.inventory_movements', '42501', null, 'anon cannot read inventory log');
select throws_ok($$insert into public.products (slug, name, price) values ('x', 'X', 1)$$, '42501', null,
  'anon cannot create products');
select throws_ok($$select public.transition_order('SL-1', 'confirmed')$$, '42501', null,
  'anon cannot call transition_order');

-- buyer places an order (used below)
select ok((public.place_order(
  jsonb_build_array(jsonb_build_object('product_id', (select id from public.products where slug = 'royal-oud'), 'qty', 1)),
  '{"name":"Buyer","email":"buyer@test.local","phone":"03001234567","address":"1 Street","city":"Lahore"}'::jsonb,
  'cod', 'aaaaaaaa-0000-0000-0000-000000000001'
) ->> 'id') is not null, 'guest can place an order');

-- ---------- link the guest order to the buyer, admin adds an internal note ----------
reset role;
update public.orders set user_id = '00000000-0000-0000-0000-0000000000b1'
 where idempotency_key = 'aaaaaaaa-0000-0000-0000-000000000001';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
select public.add_order_note(id, 'Internal: customer sounded unsure', false)
  from public.orders where idempotency_key = 'aaaaaaaa-0000-0000-0000-000000000001';

-- ---------- buyer ----------

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);

select is((select count(*)::int from public.orders), 1, 'buyer sees own order');
select is((select count(*)::int from public.order_items), 1, 'buyer sees own order items');
select is((select count(*)::int from public.order_events), 1, 'buyer sees only customer-visible events');
select throws_ok($$update public.profiles set role = 'admin' where id = auth.uid()$$, '42501', null,
  'buyer cannot change own role');
select lives_ok($$update public.profiles set full_name = 'New Name' where id = auth.uid()$$,
  'buyer can update own name');
select throws_like($$select public.transition_order(
    (select id from public.orders limit 1), 'confirmed')$$, '%Only admins%', 'buyer cannot transition orders');
select throws_ok($$update public.products set stock = 999$$, '42501', null, 'buyer cannot touch stock');
select is((select count(*)::int from public.products), 7, 'buyer sees only live products');

-- ---------- other customer ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select is((select count(*)::int from public.orders), 0, 'other customer cannot see the order');
select is((select count(*)::int from public.order_events), 0, 'other customer cannot see the events');

-- ---------- admin ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
select is((select count(*)::int from public.products), 8, 'admin sees hidden products too');
select lives_ok($$update public.products set price = 13000 where slug = 'royal-oud'$$, 'admin can edit price');
select throws_ok($$update public.products set stock = 999 where slug = 'royal-oud'$$, '42501', null,
  'admin cannot set stock directly (must use adjust_stock)');
select is(public.adjust_stock((select id from public.products where slug = 'royal-oud'), 5, 'Delivery from supplier'),
  29, 'adjust_stock adds stock (25 - 1 ordered + 5)');
select is((select count(*)::int from public.order_events), 2, 'admin sees internal events');

select * from finish();
rollback;
