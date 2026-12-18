-- SAQR private engineering memory and autonomous backlog.
-- Proposal migration only: review and test on a disposable project before production use.
-- No user conversation, workspace, or knowledge-search tables are modified.

create schema if not exists private;

create table if not exists private.saqr_engineering_strategy (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  version integer not null check (version > 0),
  goals jsonb not null default '[]'::jsonb check (jsonb_typeof(goals) = 'array'),
  non_goals jsonb not null default '[]'::jsonb check (jsonb_typeof(non_goals) = 'array'),
  risk_policy jsonb not null default '{}'::jsonb check (jsonb_typeof(risk_policy) = 'object'),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_user_id, version)
);

create unique index if not exists saqr_engineering_one_active_strategy
  on private.saqr_engineering_strategy (owner_user_id)
  where status = 'active';

create table if not exists private.saqr_engineering_backlog (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  fingerprint text not null check (length(fingerprint) between 16 and 128),
  title text not null check (length(title) between 1 and 240),
  problem text not null default '' check (length(problem) <= 8000),
  rationale text not null default '' check (length(rationale) <= 8000),
  acceptance_criteria jsonb not null default '[]'::jsonb check (jsonb_typeof(acceptance_criteria) = 'array'),
  allowed_paths jsonb not null default '[]'::jsonb check (jsonb_typeof(allowed_paths) = 'array'),
  risk_level text not null default 'low' check (risk_level in ('low', 'medium', 'high', 'critical')),
  priority_score numeric(5,2) not null default 0 check (priority_score between 0 and 100),
  status text not null default 'proposed' check (status in ('proposed', 'ready', 'leased', 'in_progress', 'blocked', 'proposed_pr', 'done', 'rejected')),
  depends_on jsonb not null default '[]'::jsonb check (jsonb_typeof(depends_on) = 'array'),
  lease_owner text,
  lease_expires_at timestamptz,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_error_code text check (last_error_code is null or length(last_error_code) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_user_id, fingerprint),
  unique (owner_user_id, id),
  check (lease_owner is null or length(btrim(lease_owner)) > 0),
  check (
    (status = 'leased' and lease_owner is not null and lease_expires_at is not null)
    or (status <> 'leased' and lease_owner is null and lease_expires_at is null)
  )
);

create index if not exists saqr_engineering_backlog_ready_idx
  on private.saqr_engineering_backlog (owner_user_id, priority_score desc, created_at)
  where status = 'ready';

create table if not exists private.saqr_engineering_cycles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  cycle_key text not null check (length(cycle_key) between 16 and 200),
  task_id uuid,
  mode text not null check (mode in ('audit', 'plan', 'execute', 'verify')),
  status text not null default 'started' check (status in ('started', 'succeeded', 'no_op', 'failed', 'blocked', 'timed_out')),
  plan_summary text not null default '' check (length(plan_summary) <= 8000),
  result_summary text not null default '' check (length(result_summary) <= 8000),
  changed_paths jsonb not null default '[]'::jsonb check (jsonb_typeof(changed_paths) = 'array'),
  test_evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(test_evidence) = 'object'),
  pr_url text check (pr_url is null or length(pr_url) <= 2048),
  commit_sha text check (commit_sha is null or length(commit_sha) <= 80),
  failure_code text check (failure_code is null or length(failure_code) <= 120),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms bigint check (duration_ms is null or duration_ms >= 0),
  unique (owner_user_id, cycle_key),
  unique (owner_user_id, id),
  foreign key (owner_user_id, task_id) references private.saqr_engineering_backlog(owner_user_id, id)
);

create index if not exists saqr_engineering_cycles_recent_idx
  on private.saqr_engineering_cycles (owner_user_id, started_at desc);

create table if not exists private.saqr_engineering_memory (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('decision', 'architecture', 'repository_map', 'known_issue', 'failed_approach', 'lesson', 'risk')),
  subject text not null check (length(subject) between 1 and 240),
  content text not null check (length(content) between 1 and 12000),
  source_cycle_id uuid,
  source_pr_url text check (source_pr_url is null or length(source_pr_url) <= 2048),
  confidence numeric(4,3) not null default 0.5 check (confidence between 0 and 1),
  tags jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array'),
  supersedes_id uuid,
  review_status text not null default 'proposed' check (review_status in ('proposed', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (owner_user_id, id),
  foreign key (owner_user_id, source_cycle_id) references private.saqr_engineering_cycles(owner_user_id, id),
  foreign key (owner_user_id, supersedes_id) references private.saqr_engineering_memory(owner_user_id, id)
);

create index if not exists saqr_engineering_memory_accepted_idx
  on private.saqr_engineering_memory (owner_user_id, kind, created_at desc)
  where review_status = 'accepted';

-- RLS is enabled with no policies for anon/authenticated: access is backend-only.
-- service_role bypasses RLS in Supabase and is never exposed to browser or agent runner.
alter table private.saqr_engineering_strategy enable row level security;
alter table private.saqr_engineering_backlog enable row level security;
alter table private.saqr_engineering_cycles enable row level security;
alter table private.saqr_engineering_memory enable row level security;

revoke all on
  private.saqr_engineering_strategy,
  private.saqr_engineering_backlog,
  private.saqr_engineering_cycles,
  private.saqr_engineering_memory
from public, anon, authenticated;
grant select, insert, update, delete on
  private.saqr_engineering_strategy,
  private.saqr_engineering_backlog,
  private.saqr_engineering_cycles,
  private.saqr_engineering_memory
to service_role;

-- Atomically claim one ready task; concurrent workers skip already-locked rows.
create or replace function private.lease_saqr_engineering_task(
  p_owner_user_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 900
)
returns setof private.saqr_engineering_backlog
language sql
security definer
set search_path = ''
as $$
  with candidate as (
    select b.id
      from private.saqr_engineering_backlog b
     where p_owner_user_id is not null
       and nullif(btrim(p_worker_id), '') is not null
       and b.owner_user_id = p_owner_user_id
       and (b.status = 'ready' or (b.status = 'leased' and b.lease_expires_at < now()))
     order by b.priority_score desc, b.created_at asc
     for update skip locked
     limit 1
  )
  update private.saqr_engineering_backlog b
     set status = 'leased',
         lease_owner = left(btrim(p_worker_id), 120),
         lease_expires_at = now() + make_interval(secs => greatest(60, least(p_lease_seconds, 3600))),
         attempt_count = b.attempt_count + 1,
         updated_at = now()
    from candidate c
   where b.id = c.id
  returning b.*;
$$;

revoke all on function private.lease_saqr_engineering_task(uuid, text, integer) from public, anon, authenticated;
-- Public PostgREST entry point; the underlying tables remain in the private schema.
-- Only service_role can invoke this wrapper. It returns JSON to avoid exposing private table types.
create or replace function public.saqr_engineering_lease_task(
  p_owner_user_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 900
)
returns jsonb
language sql
security definer
set search_path = ''
as $saqr$
  select to_jsonb(task)
    from private.lease_saqr_engineering_task(p_owner_user_id, p_worker_id, p_lease_seconds) as task
   limit 1;
$saqr$;

revoke all on function public.saqr_engineering_lease_task(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.saqr_engineering_lease_task(uuid, text, integer) to service_role;
