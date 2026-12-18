'use strict';
const { planEngineeringBacklog } = require('./planner');
const { buildCtoSupervisorPlan, buildRoadmapGapProposals } = require('./supervisor');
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
  const latest = state.cycles[0] || null;
  let nextAction = 'no_eligible_task';
  if (selected) nextAction = 'ready_for_controlled_lease';
  else if (counts.human_review || counts.proposed) nextAction = 'human_review_backlog';
  else if (counts.blocked) nextAction = 'resolve_task_dependencies';
  const ctoSupervisor = buildCtoSupervisorPlan({ state, verifiedEvidence: state.roadmap_evidence || {} });
  const roadmapGapProposals = buildRoadmapGapProposals(ctoSupervisor);
  return {
    strategy_version: state.strategy && Number.isInteger(state.strategy.version) ? state.strategy.version : null,
    backlog_counts: state.backlog.counts && typeof state.backlog.counts === 'object' ? state.backlog.counts : {},
    plan_counts: counts, plan, selected_task: selected, accepted_memory_count: state.memory.length,
    latest_cycle: latest ? { mode: latest.mode || null, status: latest.status || null, started_at: latest.started_at || null,
      result_summary: String(latest.result_summary || '').slice(0, 1000) } : null,
    cto_supervisor: ctoSupervisor, roadmap_gap_proposals: roadmapGapProposals,
    next_action: nextAction, execution_enabled: false, writes_performed: false
  };
}
module.exports = { buildEngineeringCyclePlan };
