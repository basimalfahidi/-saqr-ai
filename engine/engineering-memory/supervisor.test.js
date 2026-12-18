'use strict';
const assert = require('node:assert/strict');
const { buildCtoSupervisorPlan, STAGES } = require('./supervisor');

const state = { strategy: { version: 1 }, backlog: { recent: [] }, cycles: [], memory: [] };
const empty = buildCtoSupervisorPlan({ state });
assert.equal(empty.stage_count, 8);
assert.equal(empty.completed_stage_count, 0);
assert.equal(empty.current_stage.id, 1);
assert.equal(empty.next_action, 'close_current_stage_evidence_gaps');
assert.equal(empty.execution_enabled, false);
assert.equal(empty.writes_performed, false);
assert.ok(empty.current_stage.missing_evidence.includes('durable_phase_register'));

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

assert.throws(() => buildCtoSupervisorPlan({ state: null }), /state is required/);
assert.throws(() => buildCtoSupervisorPlan({ state, verifiedEvidence: [] }), /must be an object/);
assert.throws(() => buildCtoSupervisorPlan({ state: { backlog: {}, cycles: [], memory: [] } }), /incomplete/);
console.log('CTO supervisor tests passed');
