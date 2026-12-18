'use strict';
const assert = require('node:assert/strict');
const { runEngineeringCycle } = require('./worker');

const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const taskId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
function state(status = 'ready') {
  return { strategy: { version: 1, risk_policy: { max_autonomous_risk: 'low' } },
    backlog: { counts: {}, recent: [{ id: taskId, title: 'Small safe task', status, risk_level: 'low', priority_score: 90, attempt_count: 0, depends_on: [], allowed_paths: ['docs/engineering-lifecycle.md'] }] },
    cycles: [], memory: [{ kind: 'lesson', subject: 'Accepted', content: 'Use tests' }] };
}
function fakeClient(currentState = state()) {
  const calls = [];
  return { calls,
    async getState(id) { calls.push(['getState', id]); return currentState; },
    async startCycle(id, input) { calls.push(['startCycle', input]); return { cycle: { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' } }; },
    async leaseTask(id, input) { calls.push(['leaseTask', input]); return { id: taskId, title: 'Small safe task', risk_level: 'low', allowed_paths: ['docs/engineering-lifecycle.md'], status: 'leased', lease_owner: input.workerId }; },
    async finishTask(id, input) { calls.push(['finishTask', input]); return {}; },
    async finishCycle(id, input) { calls.push(['finishCycle', input]); return {}; },
    async proposeMemory(id, input) { calls.push(['proposeMemory', input]); return { ok: true }; }
  };
}
(async () => {
  const client = fakeClient();
  let executionInput;
  const result = await runEngineeringCycle({ client, ownerUserId: owner, cycleKey: 'cycle-test-key-00001', now: () => 100,
    executeTask: async input => { executionInput = input; return { status: 'proposed_pr', summary: 'Draft PR prepared', changedPaths: ['engine/a.js'], testEvidence: { npmTest: 'passed' }, prUrl: 'https://github.com/example/repo/pull/1' }; } });
  assert.equal(result.status, 'proposed_pr');
  assert.equal(executionInput.acceptedMemory.length, 1);
  assert.equal(executionInput.limits.noMerge, true);
  assert.equal(executionInput.limits.noDeploy, true);
  assert.equal(executionInput.specialist.role, 'product_planning');
  assert.equal(executionInput.specialist.executable, true);
  assert.equal(client.calls.find(x => x[0] === 'finishTask')[1].nextStatus, 'proposed_pr');
  assert.equal(client.calls.find(x => x[0] === 'finishCycle')[1].status, 'succeeded');
  assert.equal(result.learningStatus, 'proposed');
  assert.equal(client.calls.find(x => x[0] === 'proposeMemory')[1].kind, 'lesson');
  assert.equal(client.calls.find(x => x[0] === 'proposeMemory')[1].sourceCycleId, result.cycleId);

  const idle = fakeClient(state('proposed'));
  const idleResult = await runEngineeringCycle({ client: idle, ownerUserId: owner, cycleKey: 'cycle-test-key-00002', executeTask: async () => { throw new Error('must not execute'); } });
  assert.equal(idleResult.status, 'no_op');
  assert.equal(idle.calls.some(x => x[0] === 'leaseTask'), false);

  const failed = fakeClient();
  const failedResult = await runEngineeringCycle({ client: failed, ownerUserId: owner, cycleKey: 'cycle-test-key-00003', executeTask: async () => { throw Object.assign(new Error('private detail'), { code: 'test_failed' }); } });
  assert.equal(failedResult.status, 'failed');
  assert.equal(failed.calls.find(x => x[0] === 'finishTask')[1].nextStatus, 'blocked');
  assert.equal(failed.calls.find(x => x[0] === 'finishCycle')[1].status, 'failed');
  assert.equal(failedResult.learningStatus, 'proposed');
  assert.equal(failed.calls.find(x => x[0] === 'proposeMemory')[1].kind, 'failed_approach');

  const noLease = fakeClient();
  noLease.leaseTask = async () => null;
  const leaseResult = await runEngineeringCycle({ client: noLease, ownerUserId: owner, cycleKey: 'cycle-test-key-00004', executeTask: async () => { throw new Error('must not execute'); } });
  assert.equal(leaseResult.status, 'lease_unavailable');

  await assert.rejects(() => runEngineeringCycle({ client: fakeClient(), ownerUserId: owner, cycleKey: 'cycle-test-key-00005' }), /executor/);
  console.log('Engineering worker core tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
