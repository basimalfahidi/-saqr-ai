'use strict';

const STAGES = Object.freeze([
  { id: 1, key: 'cto_mandate', title: 'Durable CTO mandate and progress tracking',
    evidence: ['versioned_strategy', 'durable_backlog', 'durable_cycle_log', 'deterministic_supervisor', 'durable_phase_register'] },
  { id: 2, key: 'engineering_memory', title: 'Engineering memory and learning loop',
    evidence: ['owner_scoped_accepted_memory', 'cycle_outcome_learning', 'failure_cooldown', 'memory_review_separation'] },
  { id: 3, key: 'specialist_team', title: 'Specialist engineering team',
    evidence: ['bounded_specialist_roles', 'deterministic_role_routing', 'task_resource_limits', 'safe_lease_recovery'] },
  { id: 4, key: 'self_improvement', title: 'Self-improvement engine',
    evidence: ['capability_inventory', 'evidence_backed_gap_detection', 'baseline_evaluations', 'protected_policy_regressions'] },
  { id: 5, key: 'autonomous_operations', title: 'Reliable autonomous operations',
    evidence: ['managed_recurring_trigger', 'single_active_cycle', 'crash_recovery', 'cost_and_rate_circuit_breaker'] },
  { id: 6, key: 'independent_verification', title: 'Independent verification and security',
    evidence: ['independent_verifier', 'exact_sha_required_checks', 'security_scanning', 'tested_rollback'] },
  { id: 7, key: 'release_autonomy', title: 'Graduated merge and deployment autonomy',
    evidence: ['owner_enabled_release_policy', 'trusted_release_identity', 'serialized_release', 'post_deploy_health_gate', 'rollback_drill'] },
  { id: 8, key: 'continuous_evolution', title: 'Continuous product and engineering evolution',
    evidence: ['product_quality_evaluations', 'roadmap_reconciliation', 'measured_progress_reporting'] }
]);

function deriveStructuralEvidence(state) {
  const evidence = {};
  const strategy = state && state.strategy;
  if (strategy && Number.isInteger(strategy.version) && strategy.version > 0
      && Array.isArray(strategy.goals) && Array.isArray(strategy.non_goals)
      && strategy.risk_policy && typeof strategy.risk_policy === 'object' && !Array.isArray(strategy.risk_policy)) {
    evidence.versioned_strategy = true;
  }
  if (state && state.backlog && Array.isArray(state.backlog.recent)
      && state.backlog.counts && typeof state.backlog.counts === 'object' && !Array.isArray(state.backlog.counts)) {
    evidence.durable_backlog = true;
  }
  if (state && Array.isArray(state.cycles)) evidence.durable_cycle_log = true;
  if (state && state.roadmap_phase_register === true) evidence.durable_phase_register = true;
  evidence.deterministic_supervisor = true;
  return evidence;
}

function buildCtoSupervisorPlan({ state, verifiedEvidence = {} } = {}) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new TypeError('engineering state is required');
  if (!state.backlog || !Array.isArray(state.backlog.recent) || !Array.isArray(state.cycles) || !Array.isArray(state.memory)) {
    throw new TypeError('engineering state payload is incomplete');
  }
  if (!verifiedEvidence || typeof verifiedEvidence !== 'object' || Array.isArray(verifiedEvidence)) {
    throw new TypeError('verified evidence must be an object');
  }

  const evidence = { ...deriveStructuralEvidence(state), ...verifiedEvidence };
  const stages = STAGES.map(stage => {
    const missing = stage.evidence.filter(key => evidence[key] !== true);
    return { id: stage.id, key: stage.key, title: stage.title,
      status: missing.length === 0 ? 'verified_complete' : 'incomplete',
      verified_evidence_count: stage.evidence.length - missing.length,
      required_evidence_count: stage.evidence.length,
      missing_evidence: missing };
  });
  const current = stages.find(stage => stage.status !== 'verified_complete') || null;
  const allComplete = current === null;

  return Object.freeze({
    roadmap: 'SAQR Autonomous Evolution',
    stage_count: STAGES.length,
    completed_stage_count: stages.filter(stage => stage.status === 'verified_complete').length,
    current_stage: current,
    stages,
    next_action: allComplete ? 'continue_quality_monitoring' : 'close_current_stage_evidence_gaps',
    strategy_version: Number.isInteger(state.strategy && state.strategy.version) ? state.strategy.version : null,
    backlog_task_count: state.backlog.recent.length,
    cycle_count: state.cycles.length,
    accepted_memory_count: state.memory.length,
    execution_enabled: false,
    writes_performed: false,
    completion_rule: 'A stage is complete only when every required evidence key is explicitly true.'
  });
}


function buildRoadmapGapProposals(supervisorPlan, { maxProposals = 8 } = {}) {
  if (!supervisorPlan || typeof supervisorPlan !== 'object' || !Array.isArray(supervisorPlan.stages)) {
    throw new TypeError('a valid CTO supervisor plan is required');
  }
  if (!Number.isInteger(maxProposals) || maxProposals < 1 || maxProposals > 20) {
    throw new TypeError('maxProposals must be an integer from 1 to 20');
  }
  if (!Object.prototype.hasOwnProperty.call(supervisorPlan, 'current_stage')) throw new TypeError('a valid CTO supervisor plan is required');
  const stage = supervisorPlan.current_stage;
  if (stage === null) return [];
  if (!stage || typeof stage !== 'object') throw new TypeError('current roadmap stage is invalid');
  const definitions = new Map(STAGES.map(item => [item.key, item]));
  const definition = definitions.get(stage.key);
  if (!definition || !Array.isArray(stage.missing_evidence)) throw new TypeError('current roadmap stage is invalid');
  return stage.missing_evidence.slice(0, maxProposals).map((evidenceKey, index) => {
    if (!definition.evidence.includes(evidenceKey)) throw new TypeError('unknown roadmap evidence key');
    const readable = evidenceKey.replace(/_/g, ' ');
    return Object.freeze({
      fingerprint: 'saqr-roadmap-' + stage.key + '-' + evidenceKey,
      title: 'إغلاق فجوة خارطة صقر: ' + readable,
      stage_id: stage.id,
      stage_key: stage.key,
      evidence_key: evidenceKey,
      status: 'proposed',
      risk_level: 'unclassified',
      priority_score: Math.max(1, 100 - (stage.id - 1) * 8 - index),
      rationale: 'اقتراح مولّد من دليل ناقص في المرحلة الحالية؛ يحتاج تحديد نطاق ومراجعة قبل إدخاله للتنفيذ.',
      acceptance_criteria: [
        'تحديد مخرج قابل للتحقق يثبت ' + readable + '.',
        'إرفاق دليل مستقل مرتبط بإصدار أو تشغيل محدد.',
        'عدم تغيير صلاحيات الأمان أو سياسة النشر ضمن هذه المهمة.'
      ],
      allowed_paths: [],
      auto_executable: false
    });
  });
}

module.exports = { buildCtoSupervisorPlan, buildRoadmapGapProposals, deriveStructuralEvidence, STAGES };
