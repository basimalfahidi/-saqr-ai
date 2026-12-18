#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to a disposable PostgreSQL 17 database}"
: "${SAQR_DISPOSABLE_DATABASE:?Set SAQR_DISPOSABLE_DATABASE=1 only for a throwaway test database}"
if [[ "$SAQR_DISPOSABLE_DATABASE" != "1" ]]; then
  echo "Refusing to run without explicit disposable-database confirmation" >&2
  exit 1
fi
if [[ "$DATABASE_URL" == *"supabase.co"* || "$DATABASE_URL" == *"pooler.supabase.com"* ]]; then
  echo "Refusing to run against a Supabase host; use a disposable local PostgreSQL database" >&2
  exit 1
fi
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIGRATION="$ROOT/supabase/migrations/20261218180000_saqr_engineering_memory.sql"
READ_MIGRATION="$ROOT/supabase/migrations/20261218193000_saqr_engineering_read_api.sql"
ROADMAP_MIGRATION="$ROOT/supabase/migrations/20261218210000_saqr_engineering_roadmap_register.sql"

command -v psql >/dev/null 2>&1 || { echo "psql is required" >&2; exit 1; }
test -f "$MIGRATION" || { echo "Migration file not found: $MIGRATION" >&2; exit 1; }
test -f "$READ_MIGRATION" || { echo "Migration file not found: $READ_MIGRATION" >&2; exit 1; }
test -f "$ROADMAP_MIGRATION" || { echo "Migration file not found: $ROADMAP_MIGRATION" >&2; exit 1; }

echo "Preparing isolated Supabase-compatible test roles and auth schema..."
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end
$$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key);
grant usage on schema auth to public;
grant select on auth.users to public;
SQL

echo "Applying engineering-memory migration to the disposable database..."
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$MIGRATION"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$READ_MIGRATION"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROADMAP_MIGRATION"

echo "Checking RLS, grants, owner isolation, constraints, and task leasing..."
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
  owner_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  owner_b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  task_id uuid;
  leased jsonb;
  policies integer;
  table_name text;
begin
  insert into auth.users(id) values (owner_a), (owner_b) on conflict do nothing;

  foreach table_name in array array[
    'saqr_engineering_strategy',
    'saqr_engineering_backlog',
    'saqr_engineering_cycles',
    'saqr_engineering_memory'
  ] loop
    if not (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
            where n.nspname='private' and c.relname=table_name) then
      raise exception 'RLS is not enabled on %', table_name;
    end if;
    select count(*) into policies from pg_policies
      where schemaname='private' and tablename=table_name;
    if policies <> 0 then raise exception 'Unexpected RLS policy on %', table_name; end if;
    if has_table_privilege('anon', 'private.' || table_name, 'SELECT')
       or has_table_privilege('authenticated', 'private.' || table_name, 'SELECT') then
      raise exception 'Browser role has table access on %', table_name;
    end if;
    if not has_table_privilege('service_role', 'private.' || table_name, 'SELECT') then
      raise exception 'service_role is missing expected table grant on %', table_name;
    end if;
  end loop;

  if has_function_privilege('anon', 'public.saqr_engineering_lease_task(uuid,text,integer)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.saqr_engineering_lease_task(uuid,text,integer)', 'EXECUTE') then
    raise exception 'A browser role can execute the lease wrapper';
  end if;
  if not has_function_privilege('service_role', 'public.saqr_engineering_lease_task(uuid,text,integer)', 'EXECUTE') then
    raise exception 'service_role cannot execute the lease wrapper';
  end if;
  if has_schema_privilege('service_role', 'private', 'USAGE') then
    raise exception 'Migration unexpectedly broadened USAGE on the shared private schema';
  end if;

  if not (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
          where n.nspname='private' and c.relname='saqr_engineering_roadmap_evidence') then
    raise exception 'RLS is not enabled on roadmap evidence';
  end if;
  if not has_table_privilege('service_role','private.saqr_engineering_roadmap_evidence','SELECT') then
    raise exception 'service_role is missing roadmap evidence table access';
  end if;
  select count(*) into policies from pg_policies where schemaname='private' and tablename='saqr_engineering_roadmap_evidence';
  if policies <> 0 then raise exception 'Unexpected RLS policy on roadmap evidence'; end if;
  if has_table_privilege('anon','private.saqr_engineering_roadmap_evidence','SELECT')
     or has_table_privilege('authenticated','private.saqr_engineering_roadmap_evidence','SELECT') then
    raise exception 'Browser role has roadmap evidence access';
  end if;
  if has_function_privilege('anon','public.saqr_engineering_record_roadmap_evidence(uuid,text,text,text,text,text,jsonb,text)','EXECUTE')
     or has_function_privilege('authenticated','public.saqr_engineering_record_roadmap_evidence(uuid,text,text,text,text,text,jsonb,text)','EXECUTE') then
    raise exception 'Browser role can record roadmap evidence';
  end if;
  if not has_function_privilege('service_role','public.saqr_engineering_record_roadmap_evidence(uuid,text,text,text,text,text,jsonb,text)','EXECUTE') then
    raise exception 'service_role cannot record roadmap evidence';
  end if;
  perform public.saqr_engineering_record_roadmap_evidence(
    owner_a,'cto_mandate','durable_phase_register','verified',
    'independent_review','test://roadmap-register',
    '{"test":"passed"}'::jsonb,'disposable-test-verifier'
  );
  if (public.saqr_engineering_get_state(owner_a)->>'roadmap_phase_register')::boolean is distinct from true then
    raise exception 'Read API did not expose the durable phase register';
  end if;
  if (public.saqr_engineering_get_state(owner_a)->'roadmap_evidence'->>'durable_phase_register')::boolean is distinct from true then
    raise exception 'Verified roadmap evidence was not exposed';
  end if;
  if public.saqr_engineering_get_state(owner_b)->'roadmap_evidence' ? 'durable_phase_register' then
    raise exception 'Roadmap evidence leaked across owners';
  end if;

  insert into private.saqr_engineering_backlog
    (owner_user_id, fingerprint, title, status, priority_score)
  values (owner_a, 'fingerprint-owner-a-001', 'Owner A task', 'ready', 90)
  returning id into task_id;

  leased := public.saqr_engineering_lease_task(owner_a, '  test-worker  ', 1);
  if leased is null then raise exception 'Expected one task to be leased'; end if;
  if leased->>'id' <> task_id::text then raise exception 'Leased the wrong task'; end if;
  if leased->>'lease_owner' <> 'test-worker' then raise exception 'Worker id was not trimmed'; end if;
  if (leased->>'attempt_count')::integer <> 1 then raise exception 'Attempt count did not increment'; end if;
  if (leased->>'lease_expires_at')::timestamptz < now() + interval '55 seconds' then
    raise exception 'Lease duration was not clamped to the 60-second minimum';
  end if;
  if public.saqr_engineering_lease_task(owner_a, '   ', 900) is not null then
    raise exception 'Blank worker id must not lease a task';
  end if;
  if public.saqr_engineering_lease_task(owner_b, 'other-worker', 900) is not null then
    raise exception 'A different owner must not lease another owner task';
  end if;

  begin
    insert into private.saqr_engineering_cycles(owner_user_id, cycle_key, task_id, mode)
    values (owner_b, 'cross-owner-cycle-001', task_id, 'execute');
    raise exception 'Cross-owner task reference unexpectedly succeeded';
  exception when foreign_key_violation then
    null;
  end;

  raise notice 'PASS: RLS, grants, owner isolation, lease clamping, worker validation, and composite foreign keys';
end
$$;
SQL

echo "Checking concurrent SKIP LOCKED behavior..."
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into private.saqr_engineering_backlog
  (owner_user_id, fingerprint, title, status, priority_score)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'fingerprint-concurrency-001', 'Concurrent lease task', 'ready', 100);
SQL

LOCK_LOG="$(mktemp)"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c "
  begin;
  select id
    from private.saqr_engineering_backlog
   where owner_user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
     and fingerprint = 'fingerprint-concurrency-001'
   for update;
  select pg_sleep(4);
  commit;
" >"$LOCK_LOG" 2>&1 &
LOCK_PID=$!

# Give the locking transaction time to acquire its row lock.
sleep 1
LOCKED_LEASE="$(psql "$DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 -c "
  select public.saqr_engineering_lease_task(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'concurrent-worker', 60
  )::text;
")"
if [[ -n "$LOCKED_LEASE" ]]; then
  cat "$LOCK_LOG"
  wait "$LOCK_PID" || true
  rm -f "$LOCK_LOG"
  echo "Expected SKIP LOCKED to skip the row held by another transaction" >&2
  exit 1
fi

wait "$LOCK_PID"
rm -f "$LOCK_LOG"

AVAILABLE_LEASE="$(psql "$DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 -c "
  select public.saqr_engineering_lease_task(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'concurrent-worker', 60
  )::text;
")"
if [[ "$AVAILABLE_LEASE" != *"fingerprint-concurrency-001"* ]]; then
  echo "Expected the task to become leasable after the lock was released" >&2
  exit 1
fi
echo "PASS: concurrent SKIP LOCKED behavior"
 
echo "PASS: engineering-memory migration checks completed."
