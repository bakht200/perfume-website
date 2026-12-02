-- App wiring: direct order reads hide internal columns; the new read/print functions are locked to the right roles.
-- Run: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- Column privacy on direct reads
select ok(not has_column_privilege('authenticated', 'public.orders', 'admin_notes', 'SELECT'),
  'signed-in customers cannot read admin notes directly');
select ok(not has_column_privilege('authenticated', 'public.orders', 'idempotency_key', 'SELECT'),
  'signed-in customers cannot read the idempotency key');
select ok(has_column_privilege('authenticated', 'public.orders', 'status', 'SELECT'),
  'signed-in customers can still read their order status');
select ok(has_column_privilege('authenticated', 'public.orders', 'user_id', 'SELECT'),
  'order item/event policies can look up the order owner');

-- Server-side role (secret key) can use the tables
select ok(has_table_privilege('service_role', 'public.orders', 'SELECT'),
  'the server role can read orders');

-- Function privileges
select ok(not has_function_privilege('anon', 'public.admin_list_orders(integer)', 'EXECUTE'),
  'anonymous visitors cannot call admin_list_orders');
select ok(has_function_privilege('authenticated', 'public.admin_list_orders(integer)', 'EXECUTE'),
  'signed-in users may call admin_list_orders (the function checks the admin role itself)');
select ok(not has_function_privilege('anon', 'public.my_orders()', 'EXECUTE'),
  'anonymous visitors cannot call my_orders');
select ok(not has_function_privilege('anon', 'public.mark_receipts_printed(text[])', 'EXECUTE'),
  'anonymous visitors cannot mark receipts as printed');

-- Role check inside the function (no auth.uid() means not an admin)
select throws_ok($$ select public.admin_list_orders() $$, 'Only admins can view orders.',
  'a caller without the admin role gets no order data');

select * from finish();
rollback;
