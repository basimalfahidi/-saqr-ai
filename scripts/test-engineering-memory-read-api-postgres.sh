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
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
begin
 if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
 if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users(id uuid primary key);
grant usage on schema auth to public;
grant select on auth.users to public;
SQL
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/20261218180000_saqr_engineering_memory.sql"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/20261218193000_saqr_engineering_read_api.sql"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
 a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 cycle_id uuid;
 state jsonb;
begin
 insert into auth.users(id) values(a),(b) on conflict do nothing;
 insert into private.saqr_engineering_strategy(owner_user_id,version,goals)
 values(a,1,'["autonomous engineering"]');
 insert into private.saqr_engineering_backlog(owner_user_id,fingerprint,title,status,depends_on)
 values(a,'read-api-backlog-0001','Owner A task','ready','["dependency-task"]'::jsonb),
       (b,'read-api-backlog-0002','Owner B secret task','ready','[]'::jsonb);
 insert into private.saqr_engineering_cycles(owner_user_id,cycle_key,mode,status)
 values(a,'read-api-cycle-0000001','audit','succeeded') returning id into cycle_id;
 insert into private.saqr_engineering_memory(owner_user_id,kind,subject,content,source_cycle_id,review_status)
 values(a,'lesson','Accepted lesson','Visible memory',cycle_id,'accepted'),
       (a,'lesson','Pending lesson','Must remain hidden',cycle_id,'proposed'),
       (b,'decision','Other owner','Private to owner B',null,'accepted');
 if has_function_privilege('anon','public.saqr_engineering_get_state(uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.saqr_engineering_get_state(uuid)','EXECUTE') then
   raise exception 'Browser role can execute read RPC';
 end if;
 if not has_function_privilege('service_role','public.saqr_engineering_get_state(uuid)','EXECUTE') then
   raise exception 'service_role cannot execute read RPC';
 end if;
end $$;
set role service_role;
do $$
declare
 a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 state jsonb;
begin
 state := public.saqr_engineering_get_state(a);
 if state->'strategy'->>'version' <> '1' then raise exception 'Active strategy missing'; end if;
 if jsonb_array_length(state->'cycles') <> 1 then raise exception 'Cycle read failed'; end if;
 if jsonb_array_length(state->'memory') <> 1 then raise exception 'Accepted-memory filter failed'; end if;
 if state->'memory'->0->>'content' <> 'Visible memory' then raise exception 'Wrong memory returned'; end if;
 if state::text like '%Must remain hidden%' or state::text like '%Private to owner B%' then
   raise exception 'Read RPC leaked unreviewed memory or another owner data';
 end if;
 if (state->'backlog'->'counts'->>'ready')::integer <> 1 then
   raise exception 'Owner-scoped backlog count incorrect';
 end if;
 if state->'backlog'->'recent'->0->>'fingerprint' <> 'read-api-backlog-0001' then raise exception 'Backlog fingerprint was not returned to the dependency planner'; end if;
 if state->'backlog'->'recent'->0->'depends_on' <> '["dependency-task"]'::jsonb then
   raise exception 'Backlog dependencies were not returned to the planner';
 end if;
 raise notice 'PASS: owner-scoped read RPC, bounded sections, accepted-memory filter, and grants';
end $$;
reset role;
SQL
echo "PASS: engineering-memory read API PostgreSQL tests completed."
