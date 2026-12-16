-- SAQR scalable, user-isolated knowledge index.
create table if not exists public.saqr_engine_sources (
  user_id uuid not null references auth.users(id) on delete cascade,
  source_id text not null,
  title text not null,
  url text not null default '',
  source_type text not null default 'document',
  content_hash text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, source_id)
);

create table if not exists public.saqr_engine_chunks (
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_id text not null,
  source_id text not null,
  title text not null,
  url text not null default '',
  content text not null,
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content, ''))
  ) stored,
  primary key (user_id, chunk_id),
  foreign key (user_id, source_id)
    references public.saqr_engine_sources(user_id, source_id) on delete cascade
);

create index if not exists saqr_engine_chunks_search_gin
  on public.saqr_engine_chunks using gin (search_vector);
create index if not exists saqr_engine_chunks_user_source
  on public.saqr_engine_chunks (user_id, source_id);

revoke all on public.saqr_engine_sources, public.saqr_engine_chunks from anon;
grant select, insert, update, delete on public.saqr_engine_sources, public.saqr_engine_chunks to authenticated;

alter table public.saqr_engine_sources enable row level security;
alter table public.saqr_engine_chunks enable row level security;

drop policy if exists "Users manage their own SAQR knowledge sources" on public.saqr_engine_sources;
create policy "Users manage their own SAQR knowledge sources"
  on public.saqr_engine_sources for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users manage their own SAQR knowledge chunks" on public.saqr_engine_chunks;
create policy "Users manage their own SAQR knowledge chunks"
  on public.saqr_engine_chunks for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.save_saqr_knowledge_snapshot(snapshot_data jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  source_count integer := 0;
  chunk_count integer := 0;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if jsonb_typeof(snapshot_data) <> 'object'
     or snapshot_data ->> 'version' <> '1'
     or jsonb_typeof(snapshot_data -> 'sources') <> 'array'
     or jsonb_typeof(snapshot_data -> 'index' -> 'documents') <> 'array' then
    raise exception 'Invalid SAQR knowledge snapshot' using errcode = '22023';
  end if;
  if octet_length(snapshot_data::text) > 104857600 then
    raise exception 'SAQR knowledge snapshot exceeds 100 MiB' using errcode = '22001';
  end if;

  insert into public.saqr_engine_snapshots(user_id, snapshot, updated_at)
  values (current_user_id, snapshot_data, now())
  on conflict (user_id) do update
    set snapshot = excluded.snapshot, updated_at = excluded.updated_at;

  delete from public.saqr_engine_sources where user_id = current_user_id;

  insert into public.saqr_engine_sources
    (user_id, source_id, title, url, source_type, content_hash, updated_at)
  select current_user_id,
         item ->> 'id',
         coalesce(nullif(item ->> 'title', ''), item ->> 'id'),
         coalesce(item ->> 'url', ''),
         coalesce(item ->> 'sourceType', 'document'),
         coalesce(item ->> 'contentHash', ''),
         coalesce((item ->> 'updatedAt')::timestamptz, now())
  from jsonb_array_elements(snapshot_data -> 'sources') item
  where jsonb_typeof(item) = 'object'
    and nullif(item ->> 'id', '') is not null;

  get diagnostics source_count = row_count;

  insert into public.saqr_engine_chunks
    (user_id, chunk_id, source_id, title, url, content, updated_at)
  select current_user_id,
         doc ->> 'id',
         regexp_replace(doc ->> 'id', '::[^:]+$', ''),
         coalesce(doc ->> 'title', ''),
         coalesce(doc ->> 'url', ''),
         coalesce(doc ->> 'text', ''),
         coalesce((doc ->> 'updatedAt')::timestamptz, now())
  from jsonb_array_elements(snapshot_data -> 'index' -> 'documents') doc
  join public.saqr_engine_sources src
    on src.user_id = current_user_id
   and src.source_id = regexp_replace(doc ->> 'id', '::[^:]+$', '')
  where jsonb_typeof(doc) = 'object'
    and nullif(doc ->> 'id', '') is not null
    and length(coalesce(doc ->> 'text', '')) > 0;

  get diagnostics chunk_count = row_count;
  return jsonb_build_object(
    'persistent', true,
    'sources', source_count,
    'chunks', chunk_count,
    'indexed', chunk_count > 0
  );
end;
$$;

create or replace function public.search_saqr_knowledge(query_text text, result_limit integer default 6)
returns table (
  source_id text,
  title text,
  url text,
  snippet text,
  score real,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query_value as (
    select websearch_to_tsquery('simple', left(coalesce(query_text, ''), 500)) as q
  )
  select c.source_id, s.title, s.url,
         left(c.content, 420) as snippet,
         ts_rank_cd(c.search_vector, q.q) as score,
         greatest(c.updated_at, s.updated_at) as updated_at
  from public.saqr_engine_chunks c
  join public.saqr_engine_sources s
    on s.user_id = c.user_id and s.source_id = c.source_id
  cross join query_value q
  where c.user_id = (select auth.uid())
    and nullif(trim(query_text), '') is not null
    and c.search_vector @@ q.q
  order by score desc, updated_at desc
  limit greatest(1, least(coalesce(result_limit, 6), 12));
$$;

revoke all on function public.save_saqr_knowledge_snapshot(jsonb) from public, anon;
revoke all on function public.search_saqr_knowledge(text, integer) from public, anon;
grant execute on function public.save_saqr_knowledge_snapshot(jsonb) to authenticated;
grant execute on function public.search_saqr_knowledge(text, integer) to authenticated;

-- Backfill the existing private snapshot for each user into indexed rows.
insert into public.saqr_engine_sources
  (user_id, source_id, title, url, source_type, content_hash, updated_at)
select snap.user_id,
       item ->> 'id',
       coalesce(nullif(item ->> 'title', ''), item ->> 'id'),
       coalesce(item ->> 'url', ''),
       coalesce(item ->> 'sourceType', 'document'),
       coalesce(item ->> 'contentHash', ''),
       coalesce((item ->> 'updatedAt')::timestamptz, now())
from public.saqr_engine_snapshots snap
cross join lateral jsonb_array_elements(snap.snapshot -> 'sources') item
where jsonb_typeof(item) = 'object'
  and nullif(item ->> 'id', '') is not null
on conflict (user_id, source_id) do update set
  title = excluded.title, url = excluded.url, source_type = excluded.source_type,
  content_hash = excluded.content_hash, updated_at = excluded.updated_at;

insert into public.saqr_engine_chunks
  (user_id, chunk_id, source_id, title, url, content, updated_at)
select snap.user_id,
       doc ->> 'id',
       regexp_replace(doc ->> 'id', '::[^:]+$', ''),
       coalesce(doc ->> 'title', ''),
       coalesce(doc ->> 'url', ''),
       coalesce(doc ->> 'text', ''),
       coalesce((doc ->> 'updatedAt')::timestamptz, now())
from public.saqr_engine_snapshots snap
cross join lateral jsonb_array_elements(snap.snapshot -> 'index' -> 'documents') doc
join public.saqr_engine_sources src
  on src.user_id = snap.user_id
 and src.source_id = regexp_replace(doc ->> 'id', '::[^:]+$', '')
where jsonb_typeof(doc) = 'object'
  and nullif(doc ->> 'id', '') is not null
  and length(coalesce(doc ->> 'text', '')) > 0
on conflict (user_id, chunk_id) do update set
  source_id = excluded.source_id, title = excluded.title, url = excluded.url,
  content = excluded.content, updated_at = excluded.updated_at;
