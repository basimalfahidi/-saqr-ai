-- Owner-only SAQR conversation console access audit.
create table if not exists public.saqr_admin_access_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null,
  action text not null check (action in ('list_conversations','view_conversation_stats','view_conversation_messages')),
  target_conversation_id uuid null,
  target_user_id uuid null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists saqr_admin_access_audit_created_at_idx
  on public.saqr_admin_access_audit (created_at desc);
create index if not exists saqr_admin_access_audit_actor_idx
  on public.saqr_admin_access_audit (actor_user_id, created_at desc);
alter table public.saqr_admin_access_audit enable row level security;
revoke all on public.saqr_admin_access_audit from anon, authenticated;
grant all on public.saqr_admin_access_audit to service_role;
