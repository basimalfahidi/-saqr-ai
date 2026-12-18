'use strict';
const assert = require('node:assert/strict');
const { classifyChangedPaths } = require('./agent-policy');

function expect(paths, classification, eligible) {
  const result = classifyChangedPaths(paths);
  assert.equal(result.classification, classification, JSON.stringify(result));
  assert.equal(result.eligible, eligible, JSON.stringify(result));
}

expect(['engine/search/rank.js', 'engine/search/rank.test.js'], 'class-a', true);
expect(['docs/SAQR.md'], 'class-a', true);
expect(['lib/source-relevance.js'], 'class-a', true);
expect(['engine/search/rank.js', 'server.js'], 'human', false);
expect(['index.html'], 'human', false);
expect(['.github/workflows/saqr-agent.yml'], 'human', false);
expect(['agent/runner.mjs'], 'human', false);
expect(['scripts/check.js'], 'human', false);
expect(['engine/crawler/fetcher.js'], 'human', false);
expect(['engine/storage/knowledge-store.js'], 'human', false);
expect(['package.json'], 'human', false);
expect([], 'deny', false);
expect(['../server.js'], 'human', false);
expect(['/etc/passwd'], 'human', false);

console.log('SAQR agent change policy tests passed.');

// The coding runner must retain a narrow, bounded tool surface.
const fs = require('node:fs');
const runner = fs.readFileSync('agent/runner.mjs', 'utf8');
const workflow = fs.readFileSync('.github/workflows/saqr-agent.yml', 'utf8');
assert.match(runner, /const MAX_TURNS = 30;/, 'runner must have a finite tool-call budget');
assert.match(runner, /const MAX_FILE = 120_000;/, 'runner must bound file reads and writes');
assert.match(runner, /name: "list_files"/);
assert.match(runner, /name: "read_file"/);
assert.match(runner, /name: "write_file"/);
assert.match(runner, /name: "run_tests"/);
assert.doesNotMatch(runner, /name: "(?:shell|exec|terminal|run_command)"/i, 'runner must not expose arbitrary command execution');
assert.match(runner, /delete testEnv\.GEMINI_API_KEY/, 'provider credentials must not be passed into project tests');
assert.match(runner, /if \(!testsPassed\) throw new Error/, 'failed or skipped tests must block publication');
assert.match(runner, /safePath\(args\.path, \{ forWrite: true \}\)/, 'writes must pass through path validation');
assert.match(runner, /\.github/, 'workflow directory must remain protected');
assert.match(workflow, /git diff --check/, 'patch whitespace validation must run before publishing');
assert.match(workflow, /gh pr create --draft/, 'the agent must publish draft proposals only');
assert.doesNotMatch(workflow, /gh pr merge|git push .*main/i, 'the agent must never merge or push directly to main');
assert.match(workflow, /workflow_dispatch:/, 'manual control must remain available');
assert.doesNotMatch(workflow, /^\s+schedule:/m, 'scheduled autonomy remains disabled until reviewed');

console.log('SAQR agent runner safety regression tests passed.');
