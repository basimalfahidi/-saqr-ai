'use strict';

const assert = require('node:assert/strict');
const { createGitHubDraftExecutor, parseChanges, safeChangedPath } = require('./github-draft-executor');

assert.equal(safeChangedPath('engine/search/index.js'), 'engine/search/index.js');
assert.throws(() => safeChangedPath('../server.js'), /unsafe_changed_path/);
assert.throws(() => safeChangedPath('server.js'), /path_requires_human_review/);
assert.throws(() => safeChangedPath('.github/workflows/ci.yml'), /path_requires_human_review/);
assert.throws(() => parseChanges('not json', ['docs/']), /invalid_json/);
assert.throws(() => parseChanges(JSON.stringify({ summary: 'x', changes: [{ path: 'server.js', content: 'x' }] }), ['docs/']), /human_review/);
assert.throws(() => parseChanges(JSON.stringify({ summary: 'x', changes: [{ path: 'docs/a.md', content: 'x' }] }), ['engine/search/']), /task_allowlist/);
assert.throws(() => parseChanges(JSON.stringify({ summary: 'x', changes: [{ path: 'docs/a.md', content: 'x' }, { path: 'docs/a.md', content: 'y' }] }), ['docs/']), /duplicate/);
assert.throws(() => parseChanges(JSON.stringify({ summary: 'x', changes: [{ path: 'docs/a.md', content: 'x'.repeat(120001) }] }), ['docs/']), /too_large/);
assert.throws(() => parseChanges(JSON.stringify({ summary: 'x', changes: [{ path: 'docs/a.md', content: 'x' }] })), /task_path_allowlist_required/);
assert.throws(() => createGitHubDraftExecutor({ repository: 'attacker/repo' }), /Only the configured/);

(async () => {
  const calls = [];
  const fakeFetch = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.includes('generativelanguage.googleapis.com')) return {
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ summary: 'Improve search docs', changes: [{ path: 'docs/search.md', content: '# Search\n' }] }) }] } }] })
    };
    if (url.endsWith('/git/ref/heads/main')) return { ok: true, json: async () => ({ object: { sha: 'a'.repeat(40) } }) };
    if (url.endsWith('/git/refs')) return { ok: true, json: async () => ({}) };
    if (url.includes('/contents/docs/search.md?ref=')) return { ok: false, status: 404, json: async () => ({ message: 'Not Found' }) };
    if (url.endsWith('/contents/docs/search.md')) return { ok: true, json: async () => ({ commit: { sha: 'b'.repeat(40) } }) };
    if (url.endsWith('/pulls')) return { ok: true, json: async () => ({ html_url: 'https://github.com/basimalfahidi/-saqr-ai/pull/999', draft: true }) };
    throw new Error('Unexpected request: ' + url);
  };
  const execute = createGitHubDraftExecutor({ geminiApiKey: 'test-gemini', githubToken: 'test-github', fetchImpl: fakeFetch });
  const result = await execute({
    task: { id: 'task-1', title: 'Improve search docs', problem: 'Clarify search behavior', risk_level: 'low', allowed_paths: ['docs/'] },
    strategy: { version: 1 }, acceptedMemory: [], cycleId: 'cycle-1',
    limits: { draftPullRequestOnly: true, noMerge: true, noDeploy: true }
  });
  assert.equal(result.status, 'proposed_pr');
  assert.equal(result.testEvidence.githubActions, 'pending');
  assert.equal(result.testEvidence.localTests, 'not_run');
  assert.equal(result.prUrl, 'https://github.com/basimalfahidi/-saqr-ai/pull/999');
  assert.equal(calls.some(x => x.url.endsWith('/pulls') && JSON.parse(x.options.body).draft === true), true);
  assert.equal(calls.some(x => x.options.method === 'PUT' && x.url.includes('/contents/')), true);
  await assert.rejects(() => execute({
    task: { risk_level: 'high' }, cycleId: 'x', limits: { draftPullRequestOnly: true, noMerge: true, noDeploy: true }
  }), /low_risk/);
  console.log('Engineering GitHub draft executor tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
