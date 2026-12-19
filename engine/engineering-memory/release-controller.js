'use strict';

const { normalizeChangedPath } = require('./independent-verifier');

function isProtectedPath(path) {
  const segments = path.split('/');
  const basename = segments[segments.length - 1];
  return segments.some(part => ['.github', 'supabase', 'scripts'].includes(part)) ||
    /^\.env/i.test(basename) ||
    ['render.yaml', 'package-lock.json'].includes(basename.toLowerCase());
}

function evaluateRelease({
  candidate = {},
  verifiedStages = {},
  rollbackVerified = false,
  securityScanPassed = false
} = {}) {
  const blockers = [];
  for (let stage = 1; stage <= 6; stage++) {
    if (!verifiedStages || verifiedStages[stage] !== true) blockers.push('stage_' + stage + '_not_verified');
  }

  const sha = candidate && candidate.sha;
  const validSha = typeof sha === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(sha);
  if (!validSha) blockers.push('candidate_sha_invalid');

  const verification = candidate && candidate.verification;
  if (!verification || verification.eligible !== true || verification.verifiedSha !== sha) {
    blockers.push('independent_exact_sha_verification_required');
  }

  if (!candidate || candidate.riskClass !== 'class_a') blockers.push('class_a_candidate_required');

  const paths = candidate && candidate.changedPaths;
  if (!Array.isArray(paths) || paths.length === 0) {
    blockers.push('changed_paths_required');
  } else {
    const normalized = paths.map(normalizeChangedPath);
    if (normalized.some(path => path === null) ||
        new Set(normalized).size !== normalized.length ||
        normalized.some(isProtectedPath)) {
      blockers.push('protected_or_invalid_changed_paths');
    }
  }

  if (securityScanPassed !== true) blockers.push('security_scan_not_passed');
  if (rollbackVerified !== true) blockers.push('rollback_not_verified');

  const ready = blockers.length === 0;
  return Object.freeze({
    enabled: false,
    eligible: false,
    readyForOwnerApproval: ready,
    blockers,
    reason: ready ? 'awaiting_explicit_owner_release_approval' : 'release_evidence_incomplete',
    automaticMerge: false,
    automaticDeploy: false,
    ownerApprovalRequired: true,
    ownerApprovalAccepted: false
  });
}

module.exports = { evaluateRelease, isProtectedPath };
