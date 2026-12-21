'use strict';

const assert = require('node:assert/strict');
const { buildReleaseReadiness, isClassAPath } = require('./release-readiness');

const sha = 'a'.repeat(40);
const baseState = {
  strategy: { version: 1, goals: ['safe evolution'], non_goals: [], risk_policy: {} },
  backlog: { recent: [], counts: {} },
  cycles: [],
  memory: [{ id: 'accepted' }],
  roadmap_phase_register: true,
  roadmap_evidence: {
    owner_scoped_accepted_memory: true, cycle_outcome_learning: true, failure_cooldown: true, memory_review_separation: true,
    bounded_specialist_roles: true, deterministic_role_routing: true, task_resource_limits: true, safe_lease_recovery: true,
    capability_inventory: true, evidence_backed_gap_detection: true, baseline_evaluations: true, protected_policy_regressions: true,
    managed_recurring_trigger: true, single_active_cycle: true, crash_recovery: true, cost_and_rate_circuit_breaker: true,
    tested_rollback: true
  }
};
const verification = { eligible: true, verifiedSha: sha, changedPaths: ['docs/guide.md'] };
const result = buildReleaseReadiness({ state: baseState, verification, pullNumber: 7, expectedSha: sha });
assert.equal(result.readyForOwnerApproval, false);
assert.ok(result.blockers.includes('rollback_not_verified'));
assert.equal(result.rollbackEvidenceAvailable, false);
assert.equal(result.enabled, false);
assert.equal(result.automaticMerge, false);
assert.equal(result.automaticDeploy, false);
assert.equal(result.ownerApprovalRequired, true);

const incomplete = buildReleaseReadiness({
  state: { ...baseState, roadmap_evidence: {} },
  verification,
  pullNumber: 7,
  expectedSha: sha
});
assert.equal(incomplete.readyForOwnerApproval, false);
assert.ok(incomplete.blockers.includes('stage_2_not_verified'));
assert.ok(incomplete.blockers.includes('rollback_not_verified'));

const unverified = buildReleaseReadiness({
  state: baseState,
  verification: { eligible: false, verifiedSha: null, changedPaths: ['docs/guide.md'] },
  pullNumber: 7,
  expectedSha: sha
});
assert.equal(unverified.readyForOwnerApproval, false);
assert.ok(unverified.blockers.includes('independent_exact_sha_verification_required'));
assert.ok(unverified.blockers.includes('security_scan_not_passed'));

assert.equal(isClassAPath('docs/guide.md'), true);
assert.equal(isClassAPath('engine/search/ranker.js'), true);
assert.equal(isClassAPath('supabase/migrations/x.sql'), false);
assert.equal(isClassAPath('.github/workflows/x.yml'), false);
assert.equal(buildReleaseReadiness({ state: baseState, verification, pullNumber: 7, expectedSha: sha }).automaticMerge, false);

console.log('Release readiness integration tests passed.');
