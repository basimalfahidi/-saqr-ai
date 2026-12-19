'use strict';
const assert = require('node:assert/strict');
const { verifyCandidate, normalizeChangedPath } = require('./independent-verifier');
const sha = 'a'.repeat(40);
const input = { expectedSha: sha, candidateSha: sha, changedPaths: ['engine/a.js'], requiredChecks: ['Tests', 'Audit'], checkResults: [
  { name: 'Tests', sha, status: 'completed', conclusion: 'success' },
  { name: 'Audit', sha, status: 'completed', conclusion: 'success' }
], executorId: 'coder', reviewerId: 'reviewer' };
assert.equal(verifyCandidate(input).eligible, true);
assert.equal(verifyCandidate({ ...input, reviewerId: 'coder' }).eligible, false);
assert.equal(verifyCandidate({ ...input, candidateSha: 'old' }).eligible, false);
assert.equal(verifyCandidate({ ...input, changedPaths: ['supabase/migrations/x.sql'] }).eligible, false);
assert.equal(verifyCandidate({ ...input, changedPaths: ['engine/../server.js'] }).eligible, false);
assert.equal(verifyCandidate({ ...input, changedPaths: ['engine\\server.js'] }).eligible, true);
assert.equal(verifyCandidate({ ...input, changedPaths: ['engine/a.js', 'engine/a.js'] }).eligible, false);
assert.equal(verifyCandidate({ ...input, requiredChecks: ['Tests', 'Tests'] }).eligible, false);
assert.equal(verifyCandidate({ ...input, checkResults: [...input.checkResults, input.checkResults[0]] }).eligible, false);
assert.equal(verifyCandidate({ ...input, checkResults: [{ ...input.checkResults[0], status: 'in_progress' }, input.checkResults[1]] }).eligible, false);
assert.equal(verifyCandidate({ ...input, checkResults: [{ ...input.checkResults[0], sha: 'b'.repeat(40) }, input.checkResults[1]] }).eligible, false);
assert.equal(normalizeChangedPath('../secret'), null);
assert.equal(normalizeChangedPath('/etc/passwd'), null);
assert.equal(normalizeChangedPath('C:\\secret'), null);
console.log('Independent verifier policy tests passed.');
