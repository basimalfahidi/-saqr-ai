-- Allow the server-only service_role key to read owner-console source tables.
-- RLS remains enabled; service_role is never exposed to browser clients.
grant select on table public.conversations, public.messages, public.profiles to service_role;
