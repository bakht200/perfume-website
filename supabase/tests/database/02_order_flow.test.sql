-- Order lifecycle: checkout rules, every admin transition, buyer cancel/return, stock and payment side effects.
-- Run: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(54);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a2', 'admin2@test.local', now());
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a2';

select id as citrus from public.products where slug = 'citrus-bloom' \gset
select id as oud    from public.products where slug = 'royal-oud' \gset
select id as noir   from public.products where slug = 'noir-leather' \gset
select id as ocean  from public.products where slug = 'ocean-mist' \gset

-- =================================================================
-- Checkout (as anon guest)
-- =================================================================
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

-- 1 × Citrus Bloom (7500) → below free-shipping (10000) → +250
select public.place_order(
  jsonb_build_array(jsonb_build_object('product_id', :citrus, 'qty', 1)),
  '{"name":"Ali","email":"Ali@Test.local","phone":"0300-1111111","address":"1 Mall Road","city":"Lahore"}',
  'cod', '10000000-0000-0000-0000-000000000001') as o1 \gset

select is((:'o1'::jsonb ->> 'status'), 'pending', 'new order is pending');
select is((:'o1'::jsonb ->> 'subtotal')::numeric, 7500::numeric, 'subtotal uses DB price');
select is((:'o1'::jsonb ->> 'shipping_fee')::numeric, 250::numeric, 'shipping fee below threshold');
select is((:'o1'::jsonb ->> 'total')::numeric, 7750::numeric, 'total = subtotal + shipping');
select is((:'o1'::jsonb ->> 'customer_email'), 'ali@test.local', 'email normalised to lower case');
select is((:'o1'::jsonb ->> 'customer_phone'), '03001111111', 'phone normalised');
select is(jsonb_array_length(:'o1'::jsonb -> 'events'), 1, 'order has a "placed" event');
select is((:'o1'::jsonb ->> 'payment_status'), 'unpaid', 'COD starts unpaid');
select ok(not (:'o1'::jsonb ? 'idempotency_key') and not (:'o1'::jsonb ? 'admin_notes'),
  'internal fields are not exposed to buyers');

select :'o1'::jsonb ->> 'id' as o1id \gset

-- idempotency: same key → same order, stock not reduced twice
select is((public.place_order(
  jsonb_build_array(jsonb_build_object('product_id', :citrus, 'qty', 1)),
  '{"name":"Ali","email":"ali@test.local","phone":"03001111111","address":"1 Mall Road","city":"Lahore"}',
  'cod', '10000000-0000-0000-0000-000000000001') ->> 'id'), :'o1id', 'repeat submit returns the same order');
select is((select stock from public.products where id = :citrus), 24, 'stock reserved once (25 → 24)');

-- duplicates merged + free shipping (2 × 7500 = 15000 ≥ 10000)
select public.place_order(
  jsonb_build_array(jsonb_build_object('product_id', :citrus, 'qty', 1), jsonb_build_object('product_id', :citrus, 'qty', 1)),
  '{"name":"Sara","email":"sara@test.local","phone":"03002222222","address":"2 Canal Road","city":"Lahore"}',
  'cod', '10000000-0000-0000-0000-000000000002') as o2 \gset
select is(jsonb_array_length(:'o2'::jsonb -> 'items'), 1, 'duplicate lines merged into one');
select is((:'o2'::jsonb -> 'items' -> 0 ->> 'qty')::int, 2, 'merged qty = 2');
select is((:'o2'::jsonb ->> 'shipping_fee')::numeric, 0::numeric, 'free shipping above threshold');
select :'o2'::jsonb ->> 'id' as o2id \gset

-- validation
select throws_like(format($$select public.place_order('[]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}')$$),
  '%bag is empty%', 'empty bag rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"A","email":"bad","phone":"03001234567","address":"x","city":"y"}')$$, :citrus),
  '%valid email%', 'invalid email rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"A","email":"a@a.co","phone":"123","address":"x","city":"y"}')$$, :citrus),
  '%valid phone%', 'invalid phone rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"","city":"y"}')$$, :citrus),
  '%name, address and city%', 'missing address rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}', 'card')$$, :citrus),
  '%Card payments are not available%', 'card payment rejected while disabled');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":21}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}')$$, :citrus),
  '%at most 20%', 'more than 20 of one perfume rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":20},{"product_id":%s,"qty":6}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}')$$, :oud, :oud),
  '%at most 20%', 'merged quantity above 20 rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}')$$, 999999),
  '%no longer available%', 'unknown product rejected');

reset role;
update public.products set is_active = false where id = :ocean;
insert into public.inventory_movements (product_id, delta, reason) values (:noir, -25, 'manual');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}')$$, :ocean),
  '%no longer available%', 'hidden product rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}')$$, :noir),
  '%sold out%', 'sold-out product rejected');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":30}]', '{"name":"A","email":"a@a.co","phone":"03001234567","address":"x","city":"y"}')$$, :citrus),
  '%at most 20%', 'quantity guard runs before stock check');

-- pending-orders-per-phone limit (3)
select public.place_order(format('[{"product_id":%s,"qty":1}]', :citrus)::jsonb, '{"name":"P","email":"p@test.local","phone":"03009999999","address":"x","city":"y"}');
select public.place_order(format('[{"product_id":%s,"qty":1}]', :citrus)::jsonb, '{"name":"P","email":"p@test.local","phone":"03009999999","address":"x","city":"y"}');
select public.place_order(format('[{"product_id":%s,"qty":1}]', :citrus)::jsonb, '{"name":"P","email":"p@test.local","phone":"03009999999","address":"x","city":"y"}');
select throws_like(format($$select public.place_order('[{"product_id":%s,"qty":1}]', '{"name":"P","email":"p@test.local","phone":"03009999999","address":"x","city":"y"}')$$, :citrus),
  '%waiting for confirmation%', '4th pending order from the same phone rejected');

-- guest tracking
select ok(public.track_order(:'o1id', 'ALI@test.local') is not null, 'track_order works with order no. + email');
select ok(public.track_order(:'o1id', 'someone@else.com') is null, 'track_order hides order for wrong email');

-- =================================================================
-- Admin fulfilment: happy path on o1
-- =================================================================
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);

select throws_like(format($$select public.transition_order(%L, 'packed')$$, :'o1id'),
  '%cannot go from "pending" to "packed"%', 'cannot skip confirmation');
select lives_ok(format($$select public.transition_order(%L, 'confirmed', null, '{}', 'pending')$$, :'o1id'), 'pending → confirmed');
select throws_like(format($$select public.transition_order(%L, 'packed', null, '{}', 'pending')$$, :'o1id'),
  '%already updated%', 'stale update by a second admin is rejected');
select lives_ok(format($$select public.transition_order(%L, 'packed')$$, :'o1id'), 'confirmed → packed');
select throws_like(format($$select public.transition_order(%L, 'dispatched', null, '{"courier":"TCS"}')$$, :'o1id'),
  '%tracking number are required%', 'dispatch needs a tracking number');
select lives_ok(format($$select public.transition_order(%L, 'dispatched', null, '{"courier":"TCS","tracking_number":"TCS123"}')$$, :'o1id'),
  'packed → dispatched');
select is((select tracking_number from public.orders where id = :'o1id'), 'TCS123', 'tracking number stored');
select lives_ok(format($$select public.transition_order(%L, 'out_for_delivery')$$, :'o1id'), 'dispatched → out for delivery');
select lives_ok(format($$select public.transition_order(%L, 'delivered')$$, :'o1id'), 'out for delivery → delivered');
select is((select payment_status from public.orders where id = :'o1id'), 'paid', 'COD becomes paid on delivery');
select is((select count(*)::int from public.notifications where order_id = :'o1id' and template like 'order_%'), 6,
  'one buyer email queued per status (placed, confirmed, packed, dispatched, out for delivery, delivered)');

-- =================================================================
-- Admin cancel on o2 → stock restored
-- =================================================================
select throws_like(format($$select public.transition_order(%L, 'cancelled')$$, :'o2id'), '%reason is required%',
  'cancel needs a reason');
select lives_ok(format($$select public.transition_order(%L, 'cancelled', 'Customer unreachable')$$, :'o2id'), 'admin cancels');
select is((select stock from public.products where id = :citrus), 21,
  'cancel restocks (25 - 1 o1 - 2 o2 - 3 phone-limit orders + 2 restored)');

-- =================================================================
-- Failed deliveries → forced RTO
-- =================================================================
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select public.place_order(format('[{"product_id":%s,"qty":1}]', :oud)::jsonb,
  '{"name":"Omar","email":"omar@test.local","phone":"03003333333","address":"3 Saddar","city":"Karachi"}') ->> 'id' as o3id \gset

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select public.transition_order(:'o3id', 'confirmed');
select public.transition_order(:'o3id', 'packed');
select public.transition_order(:'o3id', 'dispatched', null, '{"courier":"Leopards","tracking_number":"LP1"}');
select throws_like(format($$select public.transition_order(%L, 'delivery_failed')$$, :'o3id'), '%why the delivery failed%',
  'failed delivery needs a reason');
select public.transition_order(:'o3id', 'delivery_failed', 'Phone off');
select public.transition_order(:'o3id', 'out_for_delivery', 'Retry');
select public.transition_order(:'o3id', 'delivery_failed', 'Phone off again');
select public.transition_order(:'o3id', 'out_for_delivery', 'Retry 2');
select public.transition_order(:'o3id', 'delivery_failed', 'Refused');
select throws_like(format($$select public.transition_order(%L, 'out_for_delivery')$$, :'o3id'), '%Maximum delivery attempts%',
  'no 4th delivery attempt');
select throws_like(format($$select public.transition_order(%L, 'returned_to_seller')$$, :'o3id'), '%back into stock%',
  'RTO needs a restock decision');
select lives_ok(format($$select public.transition_order(%L, 'returned_to_seller', null, '{"restock":true}')$$, :'o3id'),
  'delivery failed → returned to seller');
select is((select stock from public.products where id = :oud), 25, 'RTO with restock returns the bottle to stock');
select is((select payment_status from public.orders where id = :'o3id'), 'unpaid', 'RTO COD order stays unpaid');

-- =================================================================
-- Buyer cancel + return (guest proves email + phone)
-- =================================================================
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_like(format($$select public.cancel_my_order(%L, 'Changed mind', 'ali@test.local', '0000')$$, :'o1id'),
  '%Order not found%', 'wrong phone cannot cancel');
select throws_like(format($$select public.cancel_my_order(%L, 'Changed mind', 'ali@test.local', '03001111111')$$, :'o1id'),
  '%can no longer be cancelled%', 'delivered order cannot be cancelled');
select lives_ok(format($$select public.request_return(%L, 'Wrong scent', 'ali@test.local', '0300 1111111')$$, :'o1id'),
  'buyer requests a return within the window');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select public.transition_order(:'o1id', 'return_approved', 'Send it back via TCS');
select public.transition_order(:'o1id', 'returned', null, '{"restock":false}');
select throws_like(format($$select public.transition_order(%L, 'refunded', null, '{"amount":99999,"method":"Bank","reference":"R1"}')$$, :'o1id'),
  '%more than the order total%', 'refund cannot exceed total');
select lives_ok(format($$select public.transition_order(%L, 'refunded', null, '{"amount":7750,"method":"JazzCash","reference":"JC-1"}')$$, :'o1id'),
  'returned → refunded');
select is((select payment_status from public.orders where id = :'o1id'), 'refunded', 'payment marked refunded');

select * from finish();
rollback;
