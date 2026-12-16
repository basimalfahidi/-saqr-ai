-- SAQR AI durable per-user daily quota.
-- Apply once to the linked Supabase project. Safe to re-run.
create table if not exists public.saqr_daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_day date not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_day)
);

alter table public.saqr_daily_usage enable row level security;

revoke all on table public.saqr_daily_usage from anon, authenticated;
grant select, insert, update on table public.saqr_daily_usage to authenticated;

drop policy if exists saqr_daily_usage_select_own on public.saqr_daily_usage;
create policy saqr_daily_usage_select_own
  on public.saqr_daily_usage for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists saqr_daily_usage_insert_own on public.saqr_daily_usage;
create policy saqr_daily_usage_insert_own
  on public.saqr_daily_usage for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists saqr_daily_usage_update_own on public.saqr_daily_usage;
create policy saqr_daily_usage_update_own
  on public.saqr_daily_usage for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.saqr_consume_daily_quota(p_limit integer default 40)
returns table (allowed boolean, used integer, quota_limit integer, resets_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_day date := (now() at time zone 'UTC')::date;
  v_used integer;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Authentication required';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100000 then
    raise exception using errcode = '22023', message = 'Invalid daily quota limit';
  end if;

  insert into public.saqr_daily_usage as daily (user_id, usage_day, request_count, updated_at)
  values (v_user_id, v_day, 1, now())
  on conflict (user_id, usage_day) do update
    set request_count = daily.request_count + 1,
        updated_at = now()
    where daily.request_count < p_limit
  returning request_count into v_used;

  if v_used is null then
    select daily.request_count into v_used
    from public.saqr_daily_usage as daily
    where daily.user_id = v_user_id and daily.usage_day = v_day;
  end if;

  return query
  select (v_used <= p_limit),
         v_used,
         p_limit,
         (date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC';
end;
$$;

create or replace function public.saqr_get_daily_quota(p_limit integer default 40)
returns table (used integer, quota_limit integer, resets_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce((
      select daily.request_count
      from public.saqr_daily_usage as daily
      where daily.user_id = auth.uid()
        and daily.usage_day = (now() at time zone 'UTC')::date
    ), 0)::integer,
    p_limit,
    (date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC'
  where auth.uid() is not null
    and p_limit between 1 and 100000;
$$;

revoke all on function public.saqr_consume_daily_quota(integer) from public, anon;
revoke all on function public.saqr_get_daily_quota(integer) from public, anon;
grant execute on function public.saqr_consume_daily_quota(integer) to authenticated;
grant execute on function public.saqr_get_daily_quota(integer) to authenticated;
