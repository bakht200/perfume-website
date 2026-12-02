-- Run once in Supabase → SQL Editor (project ndakawvloyfdqrudwohe).
-- Safe to run more than once. It only grants access and promotes one account to admin.

-- 1. Server-side access for the secret key (Edge Functions, admin scripts).
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- 2. Order item and event rows check the order owner, so signed-in customers need that one column.
grant select (user_id) on public.orders to authenticated;

-- 3. Make the store owner an admin. The account must already exist (Authentication → Users).
update public.profiles
   set role = 'admin'
 where id = (select id from auth.users where email = 'admin@shahlegacy.com');

-- Check: this should show admin@shahlegacy.com with role admin.
select u.email, p.role
  from public.profiles p
  join auth.users u on u.id = p.id
 where u.email = 'admin@shahlegacy.com';
