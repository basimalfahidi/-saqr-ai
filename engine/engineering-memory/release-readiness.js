'use strict';

const { buildCtoSupervisorPlan } = require('./supervisor');
const { evaluateRelease } = require('./release-controller');

const CLASS_A_PATHS = Object.freeze([
  path => path.startsWith('docs/'),
  path => path.startsWith('engine/search/'),
  path => ['lib/source-relevance.js', 'lib/knowledge-evidence.js'].includes(path)
]);

function isClassAPath(path) {
  return typeof path === 'string' && CLASS_A_PATHS.some(allowed => allowed(path));
}

function buildReleaseReadiness({ state, verification, pullNumber, expectedSha } = {}) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new TypeError('verified engineering state is required');
  if (!verification || typeof verification !== 'object' || Array.isArray(verification)) throw new TypeError('live GitHub verification is required');
  const roadmapEvidence = state.roadmap_evidence && typeof state.roadmap_evidence === 'object'
    && !Array.isArray(state.roadmap_evidence) ? state.roadmap_evidence : {};
  const liveEvidence = { ...roadmapEvidence };
  if (verification.eligible === true && verification.verifiedSha === expectedSha) {
    liveEvidence.independent_verifier = true;
    liveEvidence.exact_sha_required_checks = true;
    liveEvidence.security_scanning = true;
  }
  const plan = buildCtoSupervisorPlan({ state, verifiedEvidence: liveEvidence });
  const verifiedStages = Object.fromEntries(plan.stages.map(stage => [stage.id, stage.status === 'verified_complete']));
  const changedPaths = Array.isArray(verification.changedPaths) ? verification.changedPaths : [];
  const candidate = {
    sha: expectedSha,
    riskClass: changedPaths.length > 0 && changedPaths.every(isClassAPath) ? 'class_a' : 'not_class_a',
    changedPaths,
    verification: {
      eligible: verification.eligible === true,
      verifiedSha: verification.verifiedSha || null
    }
  };
  const gate = evaluateRelease({
    candidate,
    verifiedStages,
    securityScanPassed: verification.eligible === true && roadmapEvidence.security_scanning === true,
    rollbackVerified: roadmapEvidence.tested_rollback === true
  });
  return Object.freeze({
    pullNumber,
    candidateSha: expectedSha,
    verificationEligible: verification.eligible === true,
    roadmap: {
      completedStages: plan.completed_stage_count,
      totalStages: 8,
      firstSixStagesVerified: [1,2,3,4,5,6].every(id => verifiedStages[id] === true),
      missingEvidence: plan.stages.slice(0,6).flatMap(stage => stage.missing_evidence.map(key => ({ stage: stage.id, evidence: key })))
    },
    changedPathCount: changedPaths.length,
    riskClass: candidate.riskClass,
    ...gate,
    enabled: false,
    eligible: false,
    automaticMerge: false,
    automaticDeploy: false,
    ownerApprovalRequired: true,
    ownerApprovalAccepted: false
  });
}

module.exports = { buildReleaseReadiness, isClassAPath };
