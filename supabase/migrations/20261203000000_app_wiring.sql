-- App wiring: receipt tracking, privacy for direct order reads, and read/print functions the website uses.
-- Run AFTER 20261202000000_init.sql (SQL Editor → paste → Run), or `npx supabase db reset` locally.
-- Safe to run more than once: functions are dropped and recreated; every other statement is idempotent.
-- Docs: docs/IMPLEMENTATION_PLAN.md

-- =====================================================================
-- 1. Receipt tracking
-- =====================================================================
alter table public.orders add column if not exists receipt_printed_at timestamptz;

-- =====================================================================
-- 2. Direct table reads of orders: customers must never see internal columns.
--    Admin notes, the idempotency key and the owner id are only returned by the RPCs below.
-- =====================================================================
revoke select on public.orders from authenticated;
grant select (id, status, payment_method, payment_status, customer_name, customer_email, customer_phone,
              ship_address, ship_city, ship_postal_code, ship_notes, currency, subtotal, shipping_fee, total,
              courier, tracking_number, tracking_url, delivery_attempts, confirmed_at, dispatched_at,
              delivered_at, cancelled_at, cancelled_reason, receipt_printed_at, created_at, updated_at)
  on public.orders to authenticated;

-- =====================================================================
-- 3. Read and print functions (security definer; each one checks who is calling)
-- =====================================================================

-- Signed-in customer: their own orders, with items and customer-visible timeline.
drop function if exists public.my_orders();
create function public.my_orders()
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.order_json(o.id)
    from public.orders o
   where o.user_id = auth.uid()
   order by o.created_at desc;
$$;

-- Admin: every order with items, internal notes and the full timeline.
drop function if exists public.admin_list_orders(int);
create function public.admin_list_orders(p_limit int default 500)
returns setof jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can view orders.';
  end if;
  return query
    select public.order_json(o.id, true)
      from public.orders o
     order by o.created_at desc
     limit least(greatest(coalesce(p_limit, 500), 1), 1000);
end;
$$;

drop function if exists public.admin_get_order(text);
create function public.admin_get_order(p_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can view orders.';
  end if;
  return public.order_json(p_id, true);
end;
$$;

-- Admin: record that receipts were printed for these orders (used for the "Receipt printed" tag).
drop function if exists public.mark_receipts_printed(text[]);
create function public.mark_receipts_printed(p_ids text[])
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.is_admin() then
    raise exception 'Only admins can mark receipts.';
  end if;
  update public.orders
     set receipt_printed_at = now()
   where id = any (p_ids);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- =====================================================================
-- 4. Privileges for the new functions (start locked, then grant)
-- =====================================================================
revoke all on function public.my_orders()                  from public, anon, authenticated;
revoke all on function public.admin_list_orders(int)       from public, anon, authenticated;
revoke all on function public.admin_get_order(text)        from public, anon, authenticated;
revoke all on function public.mark_receipts_printed(text[]) from public, anon, authenticated;

grant execute on function public.my_orders()                   to authenticated;
grant execute on function public.admin_list_orders(int)        to authenticated;
grant execute on function public.admin_get_order(text)         to authenticated;
grant execute on function public.mark_receipts_printed(text[]) to authenticated;
