'use strict';

function buildEngineeringReadiness({
  memoryConfigured = false,
  memorySchemaReady = false,
  geminiConfigured = false,
  executorIntegrated = false,
  backgroundTriggerEnabled = false,
  proposalPublisherConfigured = false
} = {}) {
  const checks = {
    memory_credentials: memoryConfigured === true,
    memory_schema: memorySchemaReady === true,
    model_credentials: geminiConfigured === true,
    bounded_executor: executorIntegrated === true,
    background_trigger: backgroundTriggerEnabled === true,
    draft_proposal_publisher: proposalPublisherConfigured === true
  };
  const blockers = Object.entries(checks).filter(([, ready]) => !ready).map(([name]) => name);
  return {
    ready: blockers.length === 0,
    autonomous_execution_enabled: blockers.length === 0,
    checks,
    blockers
  };
}

module.exports = { buildEngineeringReadiness };
