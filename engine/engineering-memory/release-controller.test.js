'use strict';

const assert = require('node:assert/strict');
const { evaluateRelease } = require('./release-controller');

const sha = 'a'.repeat(40);
const complete = {
  candidate: {
    sha,
    riskClass: 'class_a',
    changedPaths: ['docs/guide.md', 'engine/search/relevance.js'],
    verification: { eligible: true, verifiedSha: sha }
  },
  verifiedStages: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true },
  rollbackVerified: true,
  securityScanPassed: true
};

const ready = evaluateRelease(complete);
assert.equal(ready.readyForOwnerApproval, true);
assert.equal(ready.enabled, false);
assert.equal(ready.eligible, false);
assert.equal(ready.automaticMerge, false);
assert.equal(ready.automaticDeploy, false);
assert.equal(ready.ownerApprovalRequired, true);
assert.equal(ready.ownerApprovalAccepted, false);

const incomplete = evaluateRelease({ ...complete, verifiedStages: { 1: true, 2: true } });
assert.equal(incomplete.readyForOwnerApproval, false);
assert.ok(incomplete.blockers.includes('stage_3_not_verified'));

const stale = evaluateRelease({
  ...complete,
  candidate: { ...complete.candidate, verification: { eligible: true, verifiedSha: 'b'.repeat(40) } }
});
assert.ok(stale.blockers.includes('independent_exact_sha_verification_required'));

const protectedPath = evaluateRelease({
  ...complete,
  candidate: { ...complete.candidate, changedPaths: ['docs/guide.md', '.github/workflows/release.yml'] }
});
assert.ok(protectedPath.blockers.includes('protected_or_invalid_changed_paths'));

const missingRollback = evaluateRelease({ ...complete, rollbackVerified: false });
assert.ok(missingRollback.blockers.includes('rollback_not_verified'));

const runtimeCannotEnable = evaluateRelease({ ...complete, enabled: true, ownerApproved: true });
assert.equal(runtimeCannotEnable.enabled, false);
assert.equal(runtimeCannotEnable.automaticMerge, false);
assert.equal(runtimeCannotEnable.automaticDeploy, false);

console.log('Release readiness gate tests passed.');
