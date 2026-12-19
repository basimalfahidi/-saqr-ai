'use strict';

const assert = require('node:assert/strict');
const { createGitHubEvidenceVerifier, hasNextPage } = require('./github-evidence-verifier');

const sha = 'a'.repeat(40);
function response(data, link = null) {
  return { ok: true, status: 200, headers: { get: name => name === 'link' ? link : null }, json: async () => data };
}
function fixture({ reviewState = 'APPROVED', reviewUser = 'independent-reviewer', checkConclusion = 'success', headSha = sha, prState = 'open', nextPage = false } = {}) {
  const urls = [];
  const fetchImpl = async url => {
    urls.push(url);
    if (url.endsWith('/pulls/7')) return response({ state: prState, head: { sha: headSha }, base: { repo: { full_name: 'basimalfahidi/-saqr-ai' } }, user: { login: 'saqr-agent' } });
    if (url.includes('/files?')) return response([{ filename: 'docs/guide.md' }], nextPage ? '<https://api.github.com/next>; rel="next"' : null);
    if (url.includes('/check-runs?')) return response([
      { name: 'Tests (Node 22)', head_sha: sha, status: 'completed', conclusion: checkConclusion },
      { name: 'Dependency vulnerability audit', head_sha: sha, status: 'completed', conclusion: 'success' }
    ]);
    if (url.includes('/reviews?')) return response([{ user: { login: reviewUser }, state: reviewState, commit_id: sha, submitted_at: '2026-12-19T12:00:00Z' }]);
    throw new Error('unexpected_url');
  };
  return { fetchImpl, urls };
}

(async () => {
  const good = fixture();
  const verify = createGitHubEvidenceVerifier({ githubToken: 'test-token', fetchImpl: good.fetchImpl });
  const accepted = await verify({ pullNumber: 7, expectedSha: sha });
  assert.equal(accepted.eligible, true);
  assert.equal(accepted.approvedReviewer, 'independent-reviewer');
  assert.equal(good.urls.length, 4);

  const multipleApprovals = fixture();
  const multipleFetch = multipleApprovals.fetchImpl;
  const multiVerifier = createGitHubEvidenceVerifier({ githubToken: 'x', fetchImpl: async url => {
    if (url.includes('/reviews?')) return response([
      { user: { login: 'reviewer-a' }, state: 'APPROVED', commit_id: sha, submitted_at: '2026-12-19T12:00:00Z' },
      { user: { login: 'reviewer-b' }, state: 'APPROVED', commit_id: sha, submitted_at: '2026-12-19T12:01:00Z' }
    ]);
    return multipleFetch(url);
  }});
  const multiApproved = await multiVerifier({ pullNumber: 7, expectedSha: sha });
  assert.equal(multiApproved.eligible, true);
  assert.deepEqual(multiApproved.approvedReviewers, ['reviewer-a', 'reviewer-b']);

  const pending = fixture({ reviewState: 'CHANGES_REQUESTED' });
  assert.equal((await createGitHubEvidenceVerifier({ githubToken: 'x', fetchImpl: pending.fetchImpl })({ pullNumber: 7, expectedSha: sha })).eligible, false);
  const staleApproval = fixture();
  const staleApprovalFetch = staleApproval.fetchImpl;
  const staleApprovalVerifier = createGitHubEvidenceVerifier({ githubToken: 'x', fetchImpl: async url => {
    if (url.includes('/reviews?')) return response([{ user: { login: 'reviewer-old' }, state: 'APPROVED', commit_id: 'b'.repeat(40), submitted_at: '2026-12-19T12:00:00Z' }]);
    return staleApprovalFetch(url);
  }});
  const staleApprovalResult = await staleApprovalVerifier({ pullNumber: 7, expectedSha: sha });
  assert.equal(staleApprovalResult.eligible, false);
  assert.deepEqual(staleApprovalResult.reasons, ['independent_non_author_approval_required']);
  const red = fixture({ checkConclusion: 'failure' });
  assert.equal((await createGitHubEvidenceVerifier({ githubToken: 'x', fetchImpl: red.fetchImpl })({ pullNumber: 7, expectedSha: sha })).eligible, false);
  const stale = fixture({ headSha: 'b'.repeat(40) });
  assert.equal((await createGitHubEvidenceVerifier({ githubToken: 'x', fetchImpl: stale.fetchImpl })({ pullNumber: 7, expectedSha: sha })).eligible, false);
  const closed = fixture({ prState: 'closed' });
  assert.equal((await createGitHubEvidenceVerifier({ githubToken: 'x', fetchImpl: closed.fetchImpl })({ pullNumber: 7, expectedSha: sha })).eligible, false);
  const paged = fixture({ nextPage: true });
  assert.equal((await createGitHubEvidenceVerifier({ githubToken: 'x', fetchImpl: paged.fetchImpl })({ pullNumber: 7, expectedSha: sha })).eligible, false);
  await assert.rejects(() => verify({ pullNumber: 0, expectedSha: sha }), /pull request number/);
  assert.equal(hasNextPage({ get: () => '<https://example.test?page=2>; rel="next"' }), true);
  console.log('Live GitHub evidence verifier tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
