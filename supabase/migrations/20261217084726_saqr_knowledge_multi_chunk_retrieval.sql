create or replace function public.search_saqr_knowledge_v2(query_text text, result_limit integer default 6)
returns table (
  source_id text,
  chunk_id text,
  title text,
  url text,
  content text,
  content_length integer,
  content_truncated boolean,
  score real,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query_value as (
    select websearch_to_tsquery(
      'simple',
      regexp_replace(left(coalesce(query_text, ''), 500), '[[:space:][:punct:]]+', ' OR ', 'g')
    ) as q
  ),
  ranked as (
    select
      c.source_id,
      c.chunk_id,
      s.title,
      s.url,
      left(c.content, 2400) as content,
      char_length(c.content)::integer as content_length,
      (char_length(c.content) > 2400) as content_truncated,
      ts_rank_cd(c.search_vector, q.q) as score,
      greatest(c.updated_at, s.updated_at) as updated_at,
      row_number() over (
        partition by c.source_id
        order by ts_rank_cd(c.search_vector, q.q) desc, greatest(c.updated_at, s.updated_at) desc, c.chunk_id
      ) as source_rank
    from public.saqr_engine_chunks c
    join public.saqr_engine_sources s
      on s.user_id = c.user_id and s.source_id = c.source_id
    cross join query_value q
    where c.user_id = (select auth.uid())
      and nullif(trim(query_text), '') is not null
      and numnode(q.q) > 0
      and c.search_vector @@ q.q
  )
  select
    source_id, chunk_id, title, url, content, content_length, content_truncated, score, updated_at
  from ranked
  where source_rank <= 2
  order by score desc, updated_at desc, source_id, chunk_id
  limit greatest(1, least(coalesce(result_limit, 6), 12));
$$;

revoke all on function public.search_saqr_knowledge_v2(text, integer) from public, anon;
grant execute on function public.search_saqr_knowledge_v2(text, integer) to authenticated;
