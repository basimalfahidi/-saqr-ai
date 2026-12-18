'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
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


// The runner must validate the final patch before allowing the test suite to count as passed.
const runner = fs.readFileSync('agent/runner.mjs', 'utf8');
assert.match(runner, /name: "check_diff"/);
assert.match(runner, /spawnSync\("git", \["diff", "--check"\]/);
assert.match(runner, /if \(!diffPassed\) return \{ exitCode: 1/);
assert.match(runner, /diffPassed = false/);
assert.match(runner, /testsPassed = false/);
assert.match(runner, /After your final edit, call check_diff/);
