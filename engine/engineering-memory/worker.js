'use strict';

const { buildEngineeringCyclePlan } = require('./orchestrator');
const { buildCycleLearningProposal } = require('./learning');
const { buildSpecialistAssignment } = require('./specialists');

const WORKER_ID = 'saqr-bounded-worker';
const ALLOWED_OUTCOMES = new Set(['ready', 'blocked', 'proposed_pr']);

async function saveLearning(client, ownerUserId, input) {
  if (!client || typeof client.proposeMemory !== 'function') return 'unsupported';
  const proposal = buildCycleLearningProposal(input);
  if (!proposal) return 'skipped';
  try {
    await client.proposeMemory(ownerUserId, proposal);
    return 'proposed';
  } catch {
    return 'failed';
  }
}

async function runEngineeringCycle({ client, ownerUserId, executeTask, workerId = WORKER_ID, cycleKey, now = () => Date.now() }) {
  if (!client || typeof client.getState !== 'function' || typeof client.startCycle !== 'function' ||
      typeof client.finishCycle !== 'function' || typeof client.leaseTask !== 'function' ||
      typeof client.finishTask !== 'function') throw new TypeError('A complete engineering memory client is required');
  if (typeof executeTask !== 'function') throw new TypeError('A bounded task executor is required');
  if (typeof ownerUserId !== 'string' || !ownerUserId.trim()) throw new TypeError('An authenticated owner ID is required');
  if (typeof workerId !== 'string' || !workerId.trim() || workerId.length > 120) throw new TypeError('Invalid worker ID');
  if (typeof cycleKey !== 'string' || cycleKey.length < 16 || cycleKey.length > 200) throw new TypeError('Invalid cycle key');

  const startedAt = now();
  const state = await client.getState(ownerUserId);
  const plan = buildEngineeringCyclePlan(state);
  const selected = plan.selected_task;
  const cycleResult = await client.startCycle(ownerUserId, {
    cycleKey, mode: selected ? 'execute' : 'plan', taskId: selected ? selected.id : null,
    planSummary: JSON.stringify({ next_action: plan.next_action, plan_counts: plan.plan_counts }).slice(0, 8000)
  });
  const cycle = cycleResult && cycleResult.cycle;
  if (!cycle || typeof cycle.id !== 'string') throw new Error('Cycle persistence returned no cycle ID');

  if (!selected) {
    await client.finishCycle(ownerUserId, { cycleId: cycle.id, status: 'no_op', resultSummary: 'No autonomously eligible task; human review or dependency resolution may be required.' });
    return { status: 'no_op', cycleId: cycle.id, plan };
  }

  const leased = await client.leaseTask(ownerUserId, { taskId: selected.id, workerId, leaseSeconds: 900 });
  if (!leased || leased.id !== selected.id || leased.status !== 'leased' || leased.lease_owner !== workerId) {
    await client.finishCycle(ownerUserId, { cycleId: cycle.id, status: 'blocked', resultSummary: 'Task lease was unavailable; no execution was attempted.' });
    return { status: 'lease_unavailable', cycleId: cycle.id, taskId: selected.id };
  }

  try {
    const specialist = buildSpecialistAssignment(leased);
    if (!specialist.executable) {
      await client.finishTask(ownerUserId, { taskId: selected.id, workerId, nextStatus: 'blocked', errorCode: 'specialist_scope_not_executable' });
      await client.finishCycle(ownerUserId, { cycleId: cycle.id, status: 'blocked', resultSummary: 'Task requires owner review or a narrower specialist path scope.', durationMs: Math.max(0, now() - startedAt) });
      return { status: 'blocked', cycleId: cycle.id, taskId: selected.id, reason: 'specialist_scope_not_executable', specialist };
    }
    const execution = await executeTask({
      task: leased,
      specialist,
      strategy: state.strategy || null,
      acceptedMemory: state.memory,
      cycleId: cycle.id,
      limits: Object.freeze({ maxFiles: 8, maxChangedPaths: 20, timeoutMs: 6 * 60 * 1000, draftPullRequestOnly: true, noMerge: true, noDeploy: true })
    });
    if (!execution || !ALLOWED_OUTCOMES.has(execution.status)) throw new Error('Executor returned an unsupported outcome');
    const changedPaths = Array.isArray(execution.changedPaths) ? execution.changedPaths.slice(0, 20) : [];
    const testEvidence = execution.testEvidence && typeof execution.testEvidence === 'object' && !Array.isArray(execution.testEvidence) ? execution.testEvidence : {};
    const summary = String(execution.summary || '').slice(0, 8000);
    await client.finishTask(ownerUserId, { taskId: selected.id, workerId, nextStatus: execution.status, errorCode: execution.status === 'blocked' ? String(execution.errorCode || 'verification_failed').slice(0, 120) : null });
    await client.finishCycle(ownerUserId, {
      cycleId: cycle.id, status: execution.status === 'blocked' ? 'blocked' : 'succeeded',
      resultSummary: summary, changedPaths, testEvidence,
      prUrl: execution.status === 'proposed_pr' && typeof execution.prUrl === 'string' ? execution.prUrl.slice(0, 2048) : null,
      commitSha: typeof execution.commitSha === 'string' ? execution.commitSha.slice(0, 80) : null,
      durationMs: Math.max(0, now() - startedAt)
    });
    const learningStatus = await saveLearning(client, ownerUserId, {
      task: leased, cycleId: cycle.id, outcome: execution.status, changedPaths, testEvidence,
      failureCode: execution.errorCode || null
    });
    return { status: execution.status, cycleId: cycle.id, taskId: selected.id, summary, learningStatus,
      prUrl: execution.status === 'proposed_pr' && typeof execution.prUrl === 'string' ? execution.prUrl : null,
      commitSha: typeof execution.commitSha === 'string' ? execution.commitSha : null };
  } catch (error) {
    const code = String(error && error.code || 'worker_execution_failed').replace(/[^a-z0-9_:-]/gi, '_').slice(0, 120);
    try { await client.finishTask(ownerUserId, { taskId: selected.id, workerId, nextStatus: 'blocked', errorCode: code }); } catch {}
    try {
      await client.finishCycle(ownerUserId, { cycleId: cycle.id, status: 'failed', resultSummary: 'Execution failed; task was blocked for review.', failureCode: code, durationMs: Math.max(0, now() - startedAt) });
    } catch {}
    const learningStatus = await saveLearning(client, ownerUserId, {
      task: leased, cycleId: cycle.id, outcome: 'failed', failureCode: code
    });
    return { status: 'failed', cycleId: cycle.id, taskId: selected.id, failureCode: code, learningStatus };
  }
}

module.exports = { runEngineeringCycle, WORKER_ID, saveLearning };
