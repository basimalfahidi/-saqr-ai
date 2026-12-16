-- Return one best chunk per source and expose private per-user index counts.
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
  ),
  ranked as (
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
  ),
  best_per_source as (
    select distinct on (source_id) source_id, title, url, snippet, score, updated_at
    from ranked
    order by source_id, score desc, updated_at desc
  )
  select source_id, title, url, snippet, score, updated_at
  from best_per_source
  order by score desc, updated_at desc
  limit greatest(1, least(coalesce(result_limit, 6), 12));
$$;

create or replace function public.get_saqr_knowledge_stats()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'sources', count(distinct source_id),
    'chunks', count(*)
  )
  from public.saqr_engine_chunks
  where user_id = (select auth.uid());
$$;

revoke all on function public.get_saqr_knowledge_stats() from public, anon;
grant execute on function public.get_saqr_knowledge_stats() to authenticated;
