-- Durable, owner-scoped CTO roadmap phase register.
-- Verified evidence is written only through a service_role-only RPC after an
-- independent verifier or an explicit owner approval has supplied its proof.

create table if not exists private.saqr_engineering_roadmap_evidence (
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  stage_key text not null check (stage_key in (
    'cto_mandate','engineering_memory','specialist_team','self_improvement',
    'autonomous_operations','independent_verification','release_autonomy','continuous_evolution'
  )),
  evidence_key text not null check (
    (stage_key = 'cto_mandate' and evidence_key in (
      'versioned_strategy','durable_backlog','durable_cycle_log','deterministic_supervisor','durable_phase_register'
    )) or
    (stage_key = 'engineering_memory' and evidence_key in (
      'owner_scoped_accepted_memory','cycle_outcome_learning','failure_cooldown','memory_review_separation'
    )) or
    (stage_key = 'specialist_team' and evidence_key in (
      'bounded_specialist_roles','deterministic_role_routing','task_resource_limits','safe_lease_recovery'
    )) or
    (stage_key = 'self_improvement' and evidence_key in (
      'capability_inventory','evidence_backed_gap_detection','baseline_evaluations','protected_policy_regressions'
    )) or
    (stage_key = 'autonomous_operations' and evidence_key in (
      'managed_recurring_trigger','single_active_cycle','crash_recovery','cost_and_rate_circuit_breaker'
    )) or
    (stage_key = 'independent_verification' and evidence_key in (
      'independent_verifier','exact_sha_required_checks','security_scanning','tested_rollback'
    )) or
    (stage_key = 'release_autonomy' and evidence_key in (
      'owner_enabled_release_policy','trusted_release_identity','serialized_release','post_deploy_health_gate','rollback_drill'
    )) or
    (stage_key = 'continuous_evolution' and evidence_key in (
      'product_quality_evaluations','roadmap_reconciliation','measured_progress_reporting'
    ))
  ),
  status text not null default 'proposed' check (status in ('proposed','verified','rejected')),
  source_kind text check (source_kind is null or source_kind in (
    'owner_approval','github_check','runtime_probe','security_review','deployment_health','independent_review'
  )),
  source_ref text check (source_ref is null or length(source_ref) between 1 and 2048),
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  verified_by text check (verified_by is null or length(verified_by) between 1 and 120),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_user_id, evidence_key),
  check (
    status <> 'verified'
    or (source_kind is not null and source_ref is not null and verified_by is not null and verified_at is not null)
  )
);

create index if not exists saqr_engineering_roadmap_stage_idx
  on private.saqr_engineering_roadmap_evidence(owner_user_id, stage_key, status, updated_at desc);

alter table private.saqr_engineering_roadmap_evidence enable row level security;
revoke all on private.saqr_engineering_roadmap_evidence from public, anon, authenticated;
grant select, insert, update, delete on private.saqr_engineering_roadmap_evidence to service_role;

create or replace function public.saqr_engineering_record_roadmap_evidence(
  p_owner_user_id uuid,
  p_stage_key text,
  p_evidence_key text,
  p_status text,
  p_source_kind text default null,
  p_source_ref text default null,
  p_evidence jsonb default '{}'::jsonb,
  p_verified_by text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  evidence_row private.saqr_engineering_roadmap_evidence%rowtype;
begin
  if p_owner_user_id is null or p_stage_key is null or p_evidence_key is null
     or p_status not in ('proposed','verified','rejected')
     or jsonb_typeof(coalesce(p_evidence,'{}'::jsonb)) <> 'object'
     or octet_length(coalesce(p_evidence,'{}'::jsonb)::text) > 16000
     or (p_source_ref is not null and length(p_source_ref) > 2048)
     or (p_verified_by is not null and length(p_verified_by) > 120)
     or (p_status = 'verified' and (
       p_source_kind not in ('owner_approval','github_check','runtime_probe','security_review','deployment_health','independent_review')
       or nullif(btrim(p_source_ref),'') is null
       or nullif(btrim(p_verified_by),'') is null
     )) then
    raise exception 'invalid_roadmap_evidence' using errcode = '22023';
  end if;

  insert into private.saqr_engineering_roadmap_evidence
    (owner_user_id,stage_key,evidence_key,status,source_kind,source_ref,evidence,verified_by,verified_at)
  values
    (p_owner_user_id,p_stage_key,p_evidence_key,p_status,p_source_kind,p_source_ref,
     coalesce(p_evidence,'{}'::jsonb),p_verified_by,
     case when p_status = 'verified' then now() else null end)
  on conflict (owner_user_id,evidence_key) do update
    set stage_key = excluded.stage_key,
        status = excluded.status,
        source_kind = excluded.source_kind,
        source_ref = excluded.source_ref,
        evidence = excluded.evidence,
        verified_by = excluded.verified_by,
        verified_at = excluded.verified_at,
        updated_at = now()
  returning * into evidence_row;

  return jsonb_build_object(
    'stage_key',evidence_row.stage_key,
    'evidence_key',evidence_row.evidence_key,
    'status',evidence_row.status,
    'source_kind',evidence_row.source_kind,
    'source_ref',evidence_row.source_ref,
    'verified_at',evidence_row.verified_at
  );
end;
$$;

revoke all on function public.saqr_engineering_record_roadmap_evidence(uuid,text,text,text,text,text,jsonb,text) from public, anon, authenticated;
grant execute on function public.saqr_engineering_record_roadmap_evidence(uuid,text,text,text,text,text,jsonb,text) to service_role;

create or replace function public.saqr_engineering_get_state(p_owner_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'strategy', (select to_jsonb(s) from private.saqr_engineering_strategy s where s.owner_user_id = p_owner_user_id and s.status = 'active' order by s.version desc limit 1),
    'backlog', jsonb_build_object(
      'counts', coalesce((select jsonb_object_agg(counts.status, counts.total) from (select b.status, count(*)::integer as total from private.saqr_engineering_backlog b where b.owner_user_id = p_owner_user_id group by b.status) counts), '{}'::jsonb),
      'recent', coalesce((select jsonb_agg(to_jsonb(t) order by t.updated_at desc) from (select b.id,b.fingerprint,b.title,b.risk_level,b.priority_score,b.status,b.depends_on,b.attempt_count,b.last_error_code,b.created_at,b.updated_at from private.saqr_engineering_backlog b where b.owner_user_id = p_owner_user_id order by b.updated_at desc limit 20) t), '[]'::jsonb)
    ),
    'cycles', coalesce((select jsonb_agg(to_jsonb(c) order by c.started_at desc) from (select x.id,x.cycle_key,x.mode,x.status,x.plan_summary,x.result_summary,x.changed_paths,x.test_evidence,x.pr_url,x.commit_sha,x.failure_code,x.started_at,x.finished_at,x.duration_ms from private.saqr_engineering_cycles x where x.owner_user_id = p_owner_user_id order by x.started_at desc limit 10) c), '[]'::jsonb),
    'memory', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc) from (select x.id,x.kind,x.subject,x.content,x.confidence,x.tags,x.source_pr_url,x.created_at from private.saqr_engineering_memory x where x.owner_user_id = p_owner_user_id and x.review_status = 'accepted' order by x.created_at desc limit 20) m), '[]'::jsonb),
    'roadmap_phase_register', true,
    'roadmap_evidence', coalesce((
      select jsonb_object_agg(e.evidence_key, true)
        from private.saqr_engineering_roadmap_evidence e
       where e.owner_user_id = p_owner_user_id and e.status = 'verified'
    ), '{}'::jsonb)
  );
$$;

revoke all on function public.saqr_engineering_get_state(uuid) from public, anon, authenticated;
grant execute on function public.saqr_engineering_get_state(uuid) to service_role;
