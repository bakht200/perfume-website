-- Server-side access. The secret key (Edge Functions for email/AI, admin scripts) acts as `service_role`.
-- New Supabase projects no longer grant that role access to tables we create, so grant it explicitly.
-- service_role is never exposed to browsers; anon/authenticated stay locked down by the earlier migrations.
-- Safe to run more than once.

grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Future tables, sequences and functions created by migrations get the same access.
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
