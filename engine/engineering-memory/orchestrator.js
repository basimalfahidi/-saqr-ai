'use strict';
const { planEngineeringBacklog } = require('./planner');
const { buildCtoSupervisorPlan, buildRoadmapGapProposals } = require('./supervisor');
const { buildSpecialistAssignment } = require('./specialists');
const { buildCapabilityInventory, buildImprovementProposals } = require('./self-improvement');
const { evaluateProductQuality } = require('./product-evaluations');
const { evaluateOperationsPermit } = require('./operations-policy');

function countConsecutiveFailures(cycles) {
  let count = 0;
  for (const cycle of cycles) {
    if (!cycle || !['failed', 'blocked'].includes(cycle.status)) break;
    count += 1;
  }
  return count;
}

function buildEngineeringCyclePlan(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new TypeError('engineering state must be an object');
  if (!state.backlog || !Array.isArray(state.backlog.recent) || !Array.isArray(state.cycles) || !Array.isArray(state.memory))
    throw new TypeError('engineering state payload is incomplete');
  const plan = planEngineeringBacklog({ strategy: state.strategy || null, backlog: state.backlog.recent });
  const counts = {
    eligible: plan.filter(x => x.recommendation === 'eligible_for_lease').length,
    blocked: plan.filter(x => x.recommendation === 'blocked').length,
    human_review: plan.filter(x => x.recommendation === 'human_review_required').length,
    proposed: plan.filter(x => x.recommendation === 'review_before_ready').length
  };
  const selected = plan.find(x => x.recommendation === 'eligible_for_lease') || null;
  const selectedRecord = selected && state.backlog.recent.find(task => task && task.id === selected.id);
  const specialistAssignment = selectedRecord ? buildSpecialistAssignment(selectedRecord) : null;
  const latest = state.cycles[0] || null;
  let nextAction = 'no_eligible_task';
  if (selected) nextAction = specialistAssignment && specialistAssignment.executable
    ? 'ready_for_controlled_lease' : 'specialist_scope_requires_review';
  else if (counts.human_review || counts.proposed) nextAction = 'human_review_backlog';
  else if (counts.blocked) nextAction = 'resolve_task_dependencies';
  const ctoSupervisor = buildCtoSupervisorPlan({ state, verifiedEvidence: state.roadmap_evidence || {} });
  const roadmapGapProposals = buildRoadmapGapProposals(ctoSupervisor);
  const capabilityInventory = buildCapabilityInventory({
    verified: state.capability_evidence || {}, baselines: state.capability_baselines || {}
  });
  const selfImprovementProposals = buildImprovementProposals(capabilityInventory);
  const productQuality = evaluateProductQuality({
    baseline: state.quality_baseline || {},
    candidate: state.quality_candidate || {},
    sampleCounts: state.quality_sample_counts || {}
  });
  const verifiedStages = Object.fromEntries(ctoSupervisor.stages.map(stage => [stage.id, stage.status === 'verified_complete']));
  const activeCycles = state.cycles.filter(cycle => cycle && ['running','active','leased'].includes(cycle.status)).length;
  const failureStreak = countConsecutiveFailures(state.cycles);
  const latestCycleTimestamp = latest && (latest.finished_at || latest.started_at);
  const lastCycleAt = latest ? Date.parse(latestCycleTimestamp || '') : null;
  const operationsPermit = evaluateOperationsPermit({
    enabled: false, verifiedStages, activeCycles, failureStreak, lastCycleAt,
    spendToday: 0, dailyBudget: 0
  });
  return {
    strategy_version: state.strategy && Number.isInteger(state.strategy.version) ? state.strategy.version : null,
    backlog_counts: state.backlog.counts && typeof state.backlog.counts === 'object' ? state.backlog.counts : {},
    plan_counts: counts, plan, selected_task: selected, specialist_assignment: specialistAssignment,
    accepted_memory_count: state.memory.length,
    latest_cycle: latest ? { mode: latest.mode || null, status: latest.status || null, started_at: latest.started_at || null,
      result_summary: String(latest.result_summary || '').slice(0, 1000) } : null,
    cto_supervisor: ctoSupervisor, roadmap_gap_proposals: roadmapGapProposals,
    capability_inventory: capabilityInventory, self_improvement_proposals: selfImprovementProposals,
    product_quality: productQuality, operations_permit: operationsPermit,
    next_action: nextAction, execution_enabled: false, writes_performed: false
  };
}
module.exports = { buildEngineeringCyclePlan, countConsecutiveFailures };
