-- Read-only, backend-mediated view of SAQR's private engineering memory.
-- Caller verifies the user's Supabase access token and passes the verified user ID.
-- Only service_role can execute this RPC; never expose its key to clients or CI runners.

create or replace function public.saqr_engineering_get_state(p_owner_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'strategy', (select to_jsonb(s) from private.saqr_engineering_strategy s where s.owner_user_id = p_owner_user_id and s.status = 'active' order by s.version desc limit 1),
    'backlog', jsonb_build_object(
      'counts', coalesce((select jsonb_object_agg(counts.status, counts.total) from (select b.status, count(*)::integer as total from private.saqr_engineering_backlog b where b.owner_user_id = p_owner_user_id group by b.status) counts), '{}'::jsonb),
      'recent', coalesce((select jsonb_agg(to_jsonb(t) order by t.updated_at desc) from (select b.id,b.fingerprint,b.title,b.risk_level,b.priority_score,b.status,b.depends_on,b.attempt_count,b.last_error_code,b.created_at,b.updated_at from private.saqr_engineering_backlog b where b.owner_user_id = p_owner_user_id order by b.updated_at desc limit 20) t), '[]'::jsonb)
    ),
    'cycles', coalesce((select jsonb_agg(to_jsonb(c) order by c.started_at desc) from (select x.id,x.cycle_key,x.mode,x.status,x.plan_summary,x.result_summary,x.changed_paths,x.test_evidence,x.pr_url,x.commit_sha,x.failure_code,x.started_at,x.finished_at,x.duration_ms from private.saqr_engineering_cycles x where x.owner_user_id = p_owner_user_id order by x.started_at desc limit 10) c), '[]'::jsonb),
    'memory', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc) from (select x.id,x.kind,x.subject,x.content,x.confidence,x.tags,x.source_pr_url,x.created_at from private.saqr_engineering_memory x where x.owner_user_id = p_owner_user_id and x.review_status = 'accepted' order by x.created_at desc limit 20) m), '[]'::jsonb)
  );
$$;

revoke all on function public.saqr_engineering_get_state(uuid) from public, anon, authenticated;
grant execute on function public.saqr_engineering_get_state(uuid) to service_role;
