'use strict';

const assert = require('node:assert/strict');
const { buildEngineeringReadiness } = require('./readiness');

const disabled = buildEngineeringReadiness();
assert.equal(disabled.ready, false);
assert.equal(disabled.autonomous_execution_enabled, false);
assert.deepEqual(disabled.blockers, [
  'memory_credentials', 'memory_schema', 'model_credentials',
  'bounded_executor', 'background_trigger', 'draft_proposal_publisher'
]);

const partial = buildEngineeringReadiness({
  memoryConfigured: true,
  memorySchemaReady: true,
  geminiConfigured: true
});
assert.equal(partial.ready, false);
assert.deepEqual(partial.blockers, [
  'bounded_executor', 'background_trigger', 'draft_proposal_publisher'
]);

const complete = buildEngineeringReadiness({
  memoryConfigured: true,
  memorySchemaReady: true,
  geminiConfigured: true,
  executorIntegrated: true,
  backgroundTriggerEnabled: true,
  proposalPublisherConfigured: true
});
assert.equal(complete.ready, true);
assert.equal(complete.autonomous_execution_enabled, true);
assert.deepEqual(complete.blockers, []);

console.log('SAQR engineering readiness tests passed');
