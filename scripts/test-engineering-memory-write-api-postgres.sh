#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to a disposable PostgreSQL 17 database}"
: "${SAQR_DISPOSABLE_DATABASE:?Set SAQR_DISPOSABLE_DATABASE=1 only for a throwaway test database}"
if [[ "$SAQR_DISPOSABLE_DATABASE" != "1" ]]; then echo "Refusing to run without disposable-database confirmation" >&2; exit 1; fi
if [[ "$DATABASE_URL" == *"supabase.co"* || "$DATABASE_URL" == *"pooler.supabase.com"* ]]; then echo "Refusing Supabase-hosted database URLs" >&2; exit 1; fi
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users(id uuid primary key);
grant usage on schema auth to public;
grant select on auth.users to public;
SQL
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/20261218180000_saqr_engineering_memory.sql"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/20261218193000_saqr_engineering_read_api.sql"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/20261218200000_saqr_engineering_write_api.sql"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
 a uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 b uuid:='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 task_a uuid:='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
 task_b uuid:='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
 blocked_task uuid:='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
 cycle_id uuid;
 result jsonb;
begin
 insert into auth.users(id) values(a),(b) on conflict do nothing;
 insert into private.saqr_engineering_backlog(id,owner_user_id,fingerprint,title,status,depends_on)
 values('cccccccc-cccc-4ccc-8ccc-cccccccccccc',a,'write-api-ready-task-0001','Ready A','ready','[]'::jsonb) returning id into task_a;
 insert into private.saqr_engineering_backlog(id,owner_user_id,fingerprint,title,status,depends_on)
 values('dddddddd-dddd-4ddd-8ddd-dddddddddddd',a,'write-api-blocked-task-01','Blocked A','ready','["not-complete"]'::jsonb) returning id into blocked_task;
 insert into private.saqr_engineering_backlog(id,owner_user_id,fingerprint,title,status,attempt_count,lease_owner,lease_expires_at)
 values('ffffffff-ffff-4fff-8fff-ffffffffffff',a,'write-api-exhausted-task-01','Exhausted A','leased',5,'old-worker',now()-interval '1 minute');
 insert into private.saqr_engineering_backlog(id,owner_user_id,fingerprint,title,status,depends_on)
 values('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',b,'write-api-owner-b-task-1','Owner B','ready','[]'::jsonb) returning id into task_b;

 if has_function_privilege('anon','public.saqr_engineering_start_cycle(uuid,text,text,uuid,text)','EXECUTE')
 or has_function_privilege('authenticated','public.saqr_engineering_start_cycle(uuid,text,text,uuid,text)','EXECUTE')
 or has_function_privilege('anon','public.saqr_engineering_lease_specific_task(uuid,uuid,text,integer)','EXECUTE')
 or has_function_privilege('authenticated','public.saqr_engineering_propose_memory(uuid,text,text,text,uuid,text,numeric,jsonb)','EXECUTE') then
 raise exception 'Browser role can execute a write RPC'; end if;
 if not has_function_privilege('service_role','public.saqr_engineering_start_cycle(uuid,text,text,uuid,text)','EXECUTE')
 or not has_function_privilege('service_role','public.saqr_engineering_lease_specific_task(uuid,uuid,text,integer)','EXECUTE') then
 raise exception 'service_role cannot execute expected write RPC'; end if;
end $$;
set role service_role;
do $$
declare
 a uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 b uuid:='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 task_a uuid:='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
 task_b uuid:='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
 blocked_task uuid:='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
 started jsonb;
 duplicate_start jsonb;
 leased jsonb;
 finished_task jsonb;
 finished_cycle jsonb;
 proposal jsonb;
 cycle_id uuid;
 state jsonb;
begin
 started:=public.saqr_engineering_start_cycle(a,'cycle-idempotency-00001','execute',task_a,'bounded task');
 duplicate_start:=public.saqr_engineering_start_cycle(a,'cycle-idempotency-00001','execute',task_a,'bounded task');
 cycle_id:=(started->'cycle'->>'id')::uuid;
 if (started->>'created')::boolean is not true or (duplicate_start->>'created')::boolean is not false
 or duplicate_start->'cycle'->>'id'<>cycle_id::text then raise exception 'Cycle start is not idempotent'; end if;
 leased:=public.saqr_engineering_lease_specific_task(a,task_a,'saqr-worker',120);
 if leased->>'id'<>task_a::text or leased->>'status'<>'leased' or leased->>'lease_owner'<>'saqr-worker' then raise exception 'Specific task lease failed'; end if;
 if public.saqr_engineering_lease_specific_task(a,blocked_task,'saqr-worker',120) is not null then raise exception 'Task with unresolved dependency was leased'; end if;
 if public.saqr_engineering_lease_specific_task(a,'ffffffff-ffff-4fff-8fff-ffffffffffff','saqr-worker',120) is not null then raise exception 'Exhausted task was re-leased'; end if;
 state:=public.saqr_engineering_get_state(a);
 if not exists (select 1 from jsonb_array_elements(state->'backlog'->'recent') as item(value) where item.value->>'id'='ffffffff-ffff-4fff-8fff-ffffffffffff' and item.value->>'status'='blocked' and item.value->>'last_error_code'='max_attempts_exceeded') then raise exception 'Exhausted lease was not moved to human-review blocked state'; end if;
 if public.saqr_engineering_lease_specific_task(a,task_b,'saqr-worker',120) is not null then raise exception 'Cross-owner task was leased'; end if;
 if public.saqr_engineering_finish_task(b,task_a,'saqr-worker','proposed_pr',null) is not null then raise exception 'Cross-owner task completion succeeded'; end if;
 finished_cycle:=public.saqr_engineering_finish_cycle(a,cycle_id,'succeeded','Draft PR prepared','["engine/example.js"]'::jsonb,'{"tests":"passed"}'::jsonb,'https://github.com/example/repo/pull/1',null,null,1200);
 if finished_cycle->>'status'<>'succeeded' then raise exception 'Cycle finish failed'; end if;
 if public.saqr_engineering_finish_cycle(a,cycle_id,'succeeded','retry')->>'status'<>'succeeded' then raise exception 'Cycle finish retry was not idempotent'; end if;
 proposal:=public.saqr_engineering_propose_memory(a,'lesson','Lease safety','Only accept memories after review',cycle_id,null,0.8,'["security"]'::jsonb);
 if proposal->>'review_status'<>'proposed' then raise exception 'Memory proposal was auto-accepted'; end if;
 raise notice 'PASS: idempotent cycles, dependency-safe leases, owner isolation, task completion, cycle result, proposed-only memory';
end $$;
reset role;
update private.saqr_engineering_backlog set lease_expires_at=now()-interval '1 second'
 where owner_user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
   and id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
set role service_role;
do $$
declare
 a uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 task_a uuid:='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
 leased jsonb;
 finished_task jsonb;
begin
 if public.saqr_engineering_finish_task(a,task_a,'saqr-worker','proposed_pr',null) is not null then
   raise exception 'Expired worker lease must not complete a task';
 end if;
 leased:=public.saqr_engineering_lease_specific_task(a,task_a,'saqr-worker-retry',120);
 if leased->>'lease_owner'<>'saqr-worker-retry' or (leased->>'attempt_count')::integer<>2 then
   raise exception 'Expired lease was not recovered with incremented attempt count';
 end if;
 finished_task:=public.saqr_engineering_finish_task(a,task_a,'saqr-worker-retry','proposed_pr',null);
 if finished_task->>'status'<>'proposed_pr' or finished_task->>'lease_owner' is not null then
   raise exception 'Task completion did not release lease';
 end if;
 if public.saqr_engineering_finish_task(a,task_a,'saqr-worker-retry','proposed_pr',null)->>'status'<>'proposed_pr' then
   raise exception 'Task completion retry was not idempotent';
 end if;
 raise notice 'PASS: expired lease recovery, stale worker rejection, and idempotent completion';
end $$;
reset role;
SQL
echo "PASS: engineering write API PostgreSQL tests completed."
