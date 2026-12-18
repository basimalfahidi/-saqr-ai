'use strict';
const assert = require('node:assert/strict');
const { buildCtoSupervisorPlan, buildRoadmapGapProposals, deriveStructuralEvidence, STAGES } = require('./supervisor');

const state = { strategy: { version: 1 }, backlog: { recent: [] }, cycles: [], memory: [] };
const empty = buildCtoSupervisorPlan({ state });
assert.equal(empty.stage_count, 8);
assert.equal(empty.completed_stage_count, 0);
assert.equal(empty.current_stage.id, 1);
assert.equal(empty.next_action, 'close_current_stage_evidence_gaps');
assert.equal(empty.execution_enabled, false);
assert.equal(empty.writes_performed, false);
assert.ok(empty.current_stage.missing_evidence.includes('durable_phase_register'));
const proposals = buildRoadmapGapProposals(empty);
assert.equal(proposals.length, 3);
assert.equal(proposals[0].status, 'proposed');
assert.equal(proposals[0].auto_executable, false);
assert.deepEqual(proposals[0].allowed_paths, []);
assert.match(proposals[0].fingerprint, /^saqr-roadmap-cto_mandate-/);
assert.equal(buildRoadmapGapProposals(empty, { maxProposals: 2 }).length, 2);

const foundationState = {
  strategy: { version: 1, goals: [], non_goals: [], risk_policy: {} },
  backlog: { counts: {}, recent: [] }, cycles: [], memory: []
};
assert.deepEqual(deriveStructuralEvidence(foundationState), {
  versioned_strategy: true, durable_backlog: true, durable_cycle_log: true, deterministic_supervisor: true
});
const foundationPlan = buildCtoSupervisorPlan({ state: foundationState });
const registeredState = { ...foundationState, roadmap_phase_register: true };
assert.equal(deriveStructuralEvidence(registeredState).durable_phase_register, true);
const registeredPlan = buildCtoSupervisorPlan({ state: registeredState });
assert.equal(registeredPlan.current_stage.id, 2);
assert.ok(registeredPlan.current_stage.missing_evidence.includes('owner_scoped_accepted_memory'));
assert.equal(foundationPlan.current_stage.id, 1);
assert.deepEqual(foundationPlan.current_stage.missing_evidence, ['durable_phase_register']);

const stageOneEvidence = Object.fromEntries(STAGES[0].evidence.map(key => [key, true]));
const stageOne = buildCtoSupervisorPlan({ state, verifiedEvidence: stageOneEvidence });
assert.equal(stageOne.completed_stage_count, 1);
assert.equal(stageOne.current_stage.id, 2);
assert.equal(stageOne.current_stage.status, 'incomplete');

const allEvidence = Object.fromEntries(STAGES.flatMap(stage => stage.evidence).map(key => [key, true]));
const complete = buildCtoSupervisorPlan({ state, verifiedEvidence: allEvidence });
assert.equal(complete.completed_stage_count, 8);
assert.equal(complete.current_stage, null);
assert.equal(complete.next_action, 'continue_quality_monitoring');
assert.deepEqual(buildRoadmapGapProposals(complete), []);

assert.throws(() => buildCtoSupervisorPlan({ state: null }), /state is required/);
assert.throws(() => buildCtoSupervisorPlan({ state, verifiedEvidence: [] }), /must be an object/);
assert.throws(() => buildCtoSupervisorPlan({ state: { backlog: {}, cycles: [], memory: [] } }), /incomplete/);
assert.throws(() => buildRoadmapGapProposals({ stages: [] }), /valid CTO supervisor plan/);
assert.throws(() => buildRoadmapGapProposals(empty, { maxProposals: 21 }), /maxProposals/);
console.log('CTO supervisor tests passed');
