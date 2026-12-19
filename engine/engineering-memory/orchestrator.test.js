'use strict';
const assert = require('node:assert/strict');
const { buildEngineeringCyclePlan, countConsecutiveFailures } = require('./orchestrator');
const state = {
  strategy: { version: 3, risk_policy: { max_autonomous_risk: 'low' } },
  backlog: { counts: { ready: 2, proposed: 1 }, recent: [
    { id: 'b', title: 'Blocked task', status: 'ready', risk_level: 'low', priority_score: 99, depends_on: ['a'], allowed_paths:['engine/search/rank.js'] },
    { id: 'a', title: 'Safe task', status: 'ready', risk_level: 'low', priority_score: 50, depends_on: [], allowed_paths:['docs/engineering-lifecycle.md'] },
    { id: 'c', title: 'Needs review', status: 'proposed', risk_level: 'low', priority_score: 40, depends_on: [] }
  ] },
  cycles: [{ mode: 'plan', status: 'succeeded', started_at: '2026-12-18T00:00:00Z', result_summary: 'Read-only plan' }],
  memory: [{ kind: 'decision' }]
};
assert.equal(countConsecutiveFailures([{status:'failed'},{status:'blocked'},{status:'succeeded'},{status:'failed'}]), 2);
assert.equal(countConsecutiveFailures([{status:'succeeded'},{status:'failed'}]), 0);
const result = buildEngineeringCyclePlan(state);
assert.equal(result.strategy_version, 3);
assert.equal(result.selected_task.id, 'a');
assert.equal(result.plan_counts.eligible, 1);
assert.equal(result.plan_counts.blocked, 1);
assert.equal(result.plan_counts.proposed, 1);
assert.equal(result.accepted_memory_count, 1);
assert.equal(result.latest_cycle.status, 'succeeded');
assert.equal(result.next_action, 'ready_for_controlled_lease');
assert.equal(result.specialist_assignment.role, 'product_planning');
assert.equal(result.specialist_assignment.executable, true);
assert.equal(result.capability_inventory.length, 8);
assert.ok(result.self_improvement_proposals.every(p => p.auto_executable === false));
assert.equal(result.product_quality.passed, false);
assert.equal(result.operations_permit.permitted, false);
assert.ok(result.operations_permit.blockers.includes('daily_budget_exhausted_or_invalid'));
const recentCycle = buildEngineeringCyclePlan({ ...state, cycles:[{status:'succeeded',started_at:new Date().toISOString()}] });
assert.ok(recentCycle.operations_permit.blockers.includes('cooldown_active'));
assert.equal(result.execution_enabled, false);
assert.equal(result.writes_performed, false);
assert.deepEqual(state.backlog.recent[0].depends_on, ['a']);
const blocked = buildEngineeringCyclePlan({ ...state, backlog: {counts:{},recent:[{id:'x',title:'Fix auth vulnerability',status:'ready',risk_level:'low',allowed_paths:['lib/auth.js']}] } });
assert.equal(blocked.next_action, 'specialist_scope_requires_review');
assert.equal(blocked.specialist_assignment.executable, false);
const empty = buildEngineeringCyclePlan({ backlog: { counts: {}, recent: [] }, cycles: [], memory: [] });
assert.equal(empty.selected_task, null);
assert.equal(empty.next_action, 'no_eligible_task');
assert.throws(() => buildEngineeringCyclePlan(null), /must be an object/);
assert.throws(() => buildEngineeringCyclePlan({ backlog: {}, cycles: [], memory: [] }), /incomplete/);
console.log('Engineering cycle orchestrator tests passed');
