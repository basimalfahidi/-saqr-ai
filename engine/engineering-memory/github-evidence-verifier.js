'use strict';

const { verifyCandidate } = require('./independent-verifier');

const REQUIRED_CHECKS = Object.freeze(['Tests (Node 22)', 'Dependency vulnerability audit']);
const API_ROOT = 'https://api.github.com';
const REPOSITORY = 'basimalfahidi/-saqr-ai';

function hasNextPage(headers) {
  const link = headers && typeof headers.get === 'function' ? headers.get('link') : null;
  return typeof link === 'string' && /rel="next"/.test(link);
}

function createGitHubEvidenceVerifier({ githubToken, fetchImpl = fetch, repository = REPOSITORY, requiredChecks = REQUIRED_CHECKS } = {}) {
  if (!githubToken) throw new TypeError('GitHub verification credentials are required');
  if (repository !== REPOSITORY) throw new TypeError('Only the configured SAQR repository is permitted');
  if (!Array.isArray(requiredChecks) || !requiredChecks.length || requiredChecks.some(x => typeof x !== 'string' || !x.trim()) || new Set(requiredChecks).size !== requiredChecks.length) {
    throw new TypeError('A unique required-check list is required');
  }

  async function get(path) {
    const response = await fetchImpl(API_ROOT + path, {
      method: 'GET',
      headers: {
        accept: 'application/vnd.github+json',
        authorization: 'Bearer ' + githubToken,
        'x-github-api-version': '2022-11-28'
      },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error('github_evidence_http_' + response.status);
    const data = await response.json();
    return { data, hasNext: hasNextPage(response.headers) };
  }

  return async function verifyPullRequest({ pullNumber, expectedSha } = {}) {
    if (!Number.isSafeInteger(pullNumber) || pullNumber < 1) throw new TypeError('A valid pull request number is required');
    if (typeof expectedSha !== 'string' || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(expectedSha)) {
      throw new TypeError('A valid expected commit SHA is required');
    }

    const prefix = '/repos/' + repository;
    const [prResult, filesResult, checksResult, reviewsResult] = await Promise.all([
      get(prefix + '/pulls/' + pullNumber),
      get(prefix + '/pulls/' + pullNumber + '/files?per_page=100'),
      get(prefix + '/commits/' + expectedSha + '/check-runs?per_page=100'),
      get(prefix + '/pulls/' + pullNumber + '/reviews?per_page=100')
    ]);
    const pr = prResult.data;
    if (!pr || pr.state !== 'open' || !pr.head || pr.head.sha !== expectedSha || pr.base?.repo?.full_name !== repository) {
      return Object.freeze({ eligible: false, reasons: ['pull_request_or_head_sha_mismatch'], verifiedSha: null });
    }
    if (![filesResult, checksResult, reviewsResult].every(x => Array.isArray(x.data)) ||
        filesResult.hasNext || checksResult.hasNext || reviewsResult.hasNext) {
      return Object.freeze({ eligible: false, reasons: ['github_evidence_incomplete_or_paginated'], verifiedSha: null });
    }

    const latestReviewByUser = new Map();
    for (const review of reviewsResult.data) {
      const login = review && review.user && review.user.login;
      if (typeof login !== 'string' || !login.trim() || review.commit_id !== expectedSha) continue;
      const submitted = Date.parse(review.submitted_at || '');
      if (!Number.isFinite(submitted)) continue;
      const prior = latestReviewByUser.get(login);
      if (!prior || submitted > prior.submitted) latestReviewByUser.set(login, { state: review.state, submitted });
    }
    const approvedReviewers = [...latestReviewByUser]
      .filter(([login, review]) => review.state === 'APPROVED' && login !== pr.user?.login)
      .map(([login]) => login)
      .sort();
    if (approvedReviewers.length < 1) {
      return Object.freeze({ eligible: false, reasons: ['independent_non_author_approval_required'], verifiedSha: null });
    }

    const changedPaths = filesResult.data.map(file => file && file.filename);
    const checkResults = checksResult.data.map(check => ({
      name: check.name,
      sha: check.head_sha,
      status: check.status,
      conclusion: check.conclusion
    }));
    const result = verifyCandidate({
      expectedSha,
      candidateSha: pr.head.sha,
      changedPaths,
      requiredChecks,
      checkResults,
      executorId: pr.user?.login,
      reviewerId: approvedReviewers[0]
    });
    return Object.freeze({
      ...result,
      pullNumber,
      approvedReviewer: approvedReviewers[0],
      approvedReviewers,
      changedPathCount: changedPaths.length,
      changedPaths: [...changedPaths],
      requiredChecks: [...requiredChecks]
    });
  };
}

module.exports = { createGitHubEvidenceVerifier, REQUIRED_CHECKS, hasNextPage };
