-- Backend-only transactional write API for SAQR engineering cycles.
-- All RPCs are callable only by service_role; owner IDs are supplied by the
-- authenticated server after verifying the user's Supabase bearer token.

create or replace function public.saqr_engineering_start_cycle(
  p_owner_user_id uuid,
  p_cycle_key text,
  p_mode text,
  p_task_id uuid default null,
  p_plan_summary text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cycle_row private.saqr_engineering_cycles%rowtype;
  inserted_count integer;
begin
  if p_owner_user_id is null or p_mode is null
     or p_cycle_key is null or length(p_cycle_key) < 16 or length(p_cycle_key) > 200
     or p_mode not in ('audit','plan','execute','verify')
     or coalesce(length(p_plan_summary),0) > 8000 then
    raise exception 'invalid_cycle_input' using errcode = '22023';
  end if;
  if p_task_id is not null and not exists (
    select 1 from private.saqr_engineering_backlog b
     where b.owner_user_id = p_owner_user_id and b.id = p_task_id
  ) then
    raise exception 'task_not_owned' using errcode = '22023';
  end if;

  insert into private.saqr_engineering_cycles
    (owner_user_id, cycle_key, task_id, mode, plan_summary)
  values
    (p_owner_user_id, p_cycle_key, p_task_id, p_mode, coalesce(p_plan_summary,''))
  on conflict (owner_user_id, cycle_key) do nothing;
  get diagnostics inserted_count = row_count;

  select c.* into cycle_row
    from private.saqr_engineering_cycles c
   where c.owner_user_id = p_owner_user_id and c.cycle_key = p_cycle_key;

  if cycle_row.mode <> p_mode or cycle_row.task_id is distinct from p_task_id then
    raise exception 'cycle_idempotency_conflict' using errcode = '23505';
  end if;

  return jsonb_build_object('cycle', to_jsonb(cycle_row), 'created', inserted_count = 1);
end;
$$;

create or replace function public.saqr_engineering_lease_specific_task(
  p_owner_user_id uuid,
  p_task_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 900
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  task_row private.saqr_engineering_backlog%rowtype;
begin
  if p_owner_user_id is null or p_task_id is null
     or nullif(btrim(p_worker_id),'') is null
     or length(btrim(p_worker_id)) > 120 then
    raise exception 'invalid_lease_input' using errcode = '22023';
  end if;

  update private.saqr_engineering_backlog b
     set status='blocked', lease_owner=null, lease_expires_at=null,
         last_error_code='max_attempts_exceeded', updated_at=now()
   where b.owner_user_id=p_owner_user_id and b.id=p_task_id
     and b.status='leased' and b.lease_expires_at < now() and b.attempt_count >= 5;

  with candidate as (
    select b.id
      from private.saqr_engineering_backlog b
     where b.owner_user_id = p_owner_user_id
       and b.id = p_task_id
       and b.attempt_count < 5
       and (b.status = 'ready' or (b.status = 'leased' and b.lease_expires_at < now()))
       and not exists (
         select 1
           from jsonb_array_elements(b.depends_on) dep(value)
          where jsonb_typeof(dep.value) <> 'string'
             or not exists (
               select 1 from private.saqr_engineering_backlog d
                where d.owner_user_id = b.owner_user_id
                  and d.status = 'done'
                  and (d.id::text = dep.value #>> '{}' or d.fingerprint = dep.value #>> '{}')
             )
       )
     for update skip locked
     limit 1
  )
  update private.saqr_engineering_backlog b
     set status = 'leased',
         lease_owner = left(btrim(p_worker_id),120),
         lease_expires_at = now() + make_interval(secs => greatest(60,least(coalesce(p_lease_seconds,900),3600))),
         attempt_count = b.attempt_count + 1,
         updated_at = now()
    from candidate c
   where b.id = c.id
  returning b.* into task_row;

  if task_row.id is null then return null; end if;
  return to_jsonb(task_row);
end;
$$;

create or replace function public.saqr_engineering_finish_task(
  p_owner_user_id uuid,
  p_task_id uuid,
  p_worker_id text,
  p_next_status text,
  p_error_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  task_row private.saqr_engineering_backlog%rowtype;
begin
  if p_owner_user_id is null or p_task_id is null or p_next_status is null
     or nullif(btrim(p_worker_id),'') is null
     or p_next_status not in ('ready','blocked','proposed_pr')
     or (p_error_code is not null and length(p_error_code) > 120) then
    raise exception 'invalid_task_finish_input' using errcode = '22023';
  end if;

  update private.saqr_engineering_backlog b
     set status = p_next_status,
         lease_owner = null,
         lease_expires_at = null,
         last_error_code = p_error_code,
         updated_at = now()
   where b.owner_user_id = p_owner_user_id
     and b.id = p_task_id
     and b.status = 'leased'
     and b.lease_owner = left(btrim(p_worker_id),120)
     and b.lease_expires_at > now()
     and (p_next_status <> 'ready' or b.attempt_count < 5)
  returning b.* into task_row;

  if task_row.id is null then
    select b.* into task_row
      from private.saqr_engineering_backlog b
     where b.owner_user_id = p_owner_user_id
       and b.id = p_task_id
       and b.status = p_next_status
       and b.lease_owner is null
       and b.lease_expires_at is null
       and b.last_error_code is not distinct from p_error_code;
    if task_row.id is null then return null; end if;
  end if;
  return to_jsonb(task_row);
end;
$$;

create or replace function public.saqr_engineering_finish_cycle(
  p_owner_user_id uuid,
  p_cycle_id uuid,
  p_status text,
  p_result_summary text default '',
  p_changed_paths jsonb default '[]'::jsonb,
  p_test_evidence jsonb default '{}'::jsonb,
  p_pr_url text default null,
  p_commit_sha text default null,
  p_failure_code text default null,
  p_duration_ms bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cycle_row private.saqr_engineering_cycles%rowtype;
begin
  if p_owner_user_id is null or p_cycle_id is null or p_status is null
     or p_status not in ('succeeded','no_op','failed','blocked','timed_out')
     or coalesce(length(p_result_summary),0) > 8000
     or jsonb_typeof(coalesce(p_changed_paths,'[]'::jsonb)) <> 'array'
     or jsonb_array_length(case when jsonb_typeof(coalesce(p_changed_paths,'[]'::jsonb))='array' then coalesce(p_changed_paths,'[]'::jsonb) else '[]'::jsonb end) > 50
     or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(coalesce(p_changed_paths,'[]'::jsonb))='array' then coalesce(p_changed_paths,'[]'::jsonb) else '[]'::jsonb end) item(value) where jsonb_typeof(item.value)<>'string' or length(item.value #>> '{}')>300)
     or jsonb_typeof(coalesce(p_test_evidence,'{}'::jsonb)) <> 'object'
     or octet_length(coalesce(p_test_evidence,'{}'::jsonb)::text) > 16000
     or (p_pr_url is not null and length(p_pr_url) > 2048)
     or (p_commit_sha is not null and length(p_commit_sha) > 80)
     or (p_failure_code is not null and length(p_failure_code) > 120)
     or (p_duration_ms is not null and p_duration_ms < 0) then
    raise exception 'invalid_cycle_finish_input' using errcode = '22023';
  end if;

  update private.saqr_engineering_cycles c
     set status = p_status,
         result_summary = coalesce(p_result_summary,''),
         changed_paths = coalesce(p_changed_paths,'[]'::jsonb),
         test_evidence = coalesce(p_test_evidence,'{}'::jsonb),
         pr_url = p_pr_url,
         commit_sha = p_commit_sha,
         failure_code = p_failure_code,
         duration_ms = p_duration_ms,
         finished_at = now()
   where c.owner_user_id = p_owner_user_id
     and c.id = p_cycle_id
     and c.status = 'started'
  returning c.* into cycle_row;

  if cycle_row.id is null then
    select c.* into cycle_row
      from private.saqr_engineering_cycles c
     where c.owner_user_id = p_owner_user_id and c.id = p_cycle_id;
    if cycle_row.id is null then return null; end if;
    if cycle_row.status <> p_status then
      raise exception 'cycle_already_finished' using errcode = '23514';
    end if;
  end if;
  return to_jsonb(cycle_row);
end;
$$;

create or replace function public.saqr_engineering_propose_memory(
  p_owner_user_id uuid,
  p_kind text,
  p_subject text,
  p_content text,
  p_source_cycle_id uuid default null,
  p_source_pr_url text default null,
  p_confidence numeric default 0.5,
  p_tags jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  memory_row private.saqr_engineering_memory%rowtype;
begin
  if p_owner_user_id is null or p_kind is null
     or p_kind not in ('decision','architecture','repository_map','known_issue','failed_approach','lesson','risk')
     or nullif(btrim(p_subject),'') is null or length(p_subject) > 240
     or nullif(btrim(p_content),'') is null or length(p_content) > 12000
     or (p_source_pr_url is not null and length(p_source_pr_url) > 2048)
     or p_confidence is null or p_confidence < 0 or p_confidence > 1
     or jsonb_typeof(coalesce(p_tags,'[]'::jsonb)) <> 'array'
     or jsonb_array_length(case when jsonb_typeof(coalesce(p_tags,'[]'::jsonb))='array' then coalesce(p_tags,'[]'::jsonb) else '[]'::jsonb end) > 20
     or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(coalesce(p_tags,'[]'::jsonb))='array' then coalesce(p_tags,'[]'::jsonb) else '[]'::jsonb end) item(value) where jsonb_typeof(item.value)<>'string' or length(item.value #>> '{}')>80) then
    raise exception 'invalid_memory_proposal' using errcode = '22023';
  end if;

  insert into private.saqr_engineering_memory
    (owner_user_id,kind,subject,content,source_cycle_id,source_pr_url,confidence,tags,review_status)
  values
    (p_owner_user_id,p_kind,btrim(p_subject),p_content,p_source_cycle_id,p_source_pr_url,p_confidence,coalesce(p_tags,'[]'::jsonb),'proposed')
  returning * into memory_row;
  return to_jsonb(memory_row);
end;
$$;

revoke all on function public.saqr_engineering_start_cycle(uuid,text,text,uuid,text) from public, anon, authenticated;
revoke all on function public.saqr_engineering_lease_specific_task(uuid,uuid,text,integer) from public, anon, authenticated;
revoke all on function public.saqr_engineering_finish_task(uuid,uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.saqr_engineering_finish_cycle(uuid,uuid,text,text,jsonb,jsonb,text,text,text,bigint) from public, anon, authenticated;
revoke all on function public.saqr_engineering_propose_memory(uuid,text,text,text,uuid,text,numeric,jsonb) from public, anon, authenticated;

grant execute on function public.saqr_engineering_start_cycle(uuid,text,text,uuid,text) to service_role;
grant execute on function public.saqr_engineering_lease_specific_task(uuid,uuid,text,integer) to service_role;
grant execute on function public.saqr_engineering_finish_task(uuid,uuid,text,text,text) to service_role;
grant execute on function public.saqr_engineering_finish_cycle(uuid,uuid,text,text,jsonb,jsonb,text,text,text,bigint) to service_role;
grant execute on function public.saqr_engineering_propose_memory(uuid,text,text,text,uuid,text,numeric,jsonb) to service_role;
