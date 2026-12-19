'use strict';
const PROTECTED = /(^|\/)(\.github|supabase|scripts)(\/|$)|(^|\/)(\.env[^/]*|render\.yaml|package-lock\.json)$/i;
const SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;
function normalizeChangedPath(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const path = value.replace(/\\/g, '/');
  if (path.startsWith('/') || /^[a-z]:\//i.test(path) || path.split('/').some(part => !part || part === '.' || part === '..') || path.includes('\0')) return null;
  return path;
}
function verifyCandidate({ expectedSha, candidateSha, changedPaths = [], requiredChecks = [], checkResults = [], executorId, reviewerId } = {}) {
  const reasons = [];
  if (typeof expectedSha !== 'string' || !SHA.test(expectedSha) || typeof candidateSha !== 'string' || candidateSha !== expectedSha) reasons.push('candidate_sha_mismatch');
  if (!Array.isArray(changedPaths) || changedPaths.length === 0) reasons.push('changed_paths_invalid_or_protected');
  else {
    const normalized = changedPaths.map(normalizeChangedPath);
    if (normalized.some(path => path === null) || new Set(normalized).size !== normalized.length || normalized.some(path => PROTECTED.test(path))) reasons.push('changed_paths_invalid_or_protected');
  }
  if (!Array.isArray(requiredChecks) || requiredChecks.length === 0 || requiredChecks.some(name => typeof name !== 'string' || !name.trim()) || new Set(requiredChecks).size !== requiredChecks.length) reasons.push('required_checks_missing_or_duplicated');
  if (!Array.isArray(checkResults)) reasons.push('check_results_invalid');
  else {
    const grouped = new Map();
    for (const result of checkResults) {
      if (!result || typeof result.name !== 'string') continue;
      const entries = grouped.get(result.name) || [];
      entries.push(result);
      grouped.set(result.name, entries);
    }
    if (Array.isArray(requiredChecks)) for (const name of requiredChecks) {
      const entries = grouped.get(name) || [];
      if (!entries.length) reasons.push('check_missing:' + name);
      else if (entries.length !== 1) reasons.push('check_duplicated:' + name);
      else {
        const result = entries[0];
        if (result.sha !== expectedSha) reasons.push('check_sha_mismatch:' + name);
        if (result.status !== 'completed' || result.conclusion !== 'success') reasons.push('check_not_green:' + name);
      }
    }
  }
  if (typeof executorId !== 'string' || !executorId.trim() || typeof reviewerId !== 'string' || !reviewerId.trim() || executorId === reviewerId) reasons.push('independent_reviewer_required');
  return Object.freeze({ eligible: reasons.length === 0, reasons, verifiedSha: reasons.length === 0 ? expectedSha : null, verifier: 'independent-verifier-policy-v2' });
}
module.exports = { verifyCandidate, normalizeChangedPath };
