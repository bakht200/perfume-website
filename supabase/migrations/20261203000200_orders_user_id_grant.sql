-- The row-level policies on order_items and order_events look up the parent order's owner
-- (orders.user_id = auth.uid()). Those lookups run with the signed-in user's privileges, so that
-- one column must be readable. It only holds the customer's own account id; private columns such as
-- admin_notes and idempotency_key stay unreadable.
-- Safe to run more than once.

grant select (user_id) on public.orders to authenticated;
