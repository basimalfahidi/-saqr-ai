'use strict';
const assert = require('node:assert/strict');
const { buildCycleLearningProposal, safePaths, safeTestOutcomes } = require('./learning');
const cycleId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const task = { title: 'Add bounded memory learning' };
const success = buildCycleLearningProposal({ task, cycleId, outcome: 'proposed_pr',
  changedPaths: ['docs/guide.md', '../.env', '/root/file', 'engine/worker.js'],
  testEvidence: { unit: true, integration: 'pending', output: 'API_KEY=do-not-store' } });
assert.equal(success.kind, 'lesson');
assert.equal(success.sourceCycleId, cycleId);
assert.deepEqual(safePaths(['docs/a.md', '../secret', '/etc/passwd']), ['docs/a.md']);
assert.deepEqual(safeTestOutcomes({ unit: true, integration: 'pending', arbitrary: { secret: 'x' } }),
  { unit: 'passed', integration: 'pending', arbitrary: 'reported' });
assert.equal(success.content.includes('API_KEY'), false);
assert.equal(success.content.includes('do-not-store'), false);
assert.equal(success.content.includes('../.env'), false);
const failure = buildCycleLearningProposal({ task, cycleId, outcome: 'failed', failureCode: 'test_failed' });
assert.equal(failure.kind, 'failed_approach');
assert.equal(failure.confidence, 0.35);
assert.equal(failure.content.includes('test_failed'), true);
assert.equal(buildCycleLearningProposal({ task, cycleId: 'bad', outcome: 'failed' }), null);
assert.equal(buildCycleLearningProposal({ task, cycleId, outcome: 'done' }), null);
console.log('Engineering cycle learning tests passed.');
