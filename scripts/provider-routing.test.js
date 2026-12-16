'use strict';
const assert = require('node:assert/strict');
const { createProviderRegistry, selectProvider } = require('../lib/provider-routing');

const empty = createProviderRegistry({});
assert.equal(selectProvider(empty), null, 'no configured provider must return null');

const geminiOnly = createProviderRegistry({
  gemini: { apiKey: 'test-gemini-key', model: 'gemini-test', capabilities: { vision: true, documents: true, search: true, streaming: true } }
});
assert.equal(selectProvider(geminiOnly), 'gemini');
assert.equal(selectProvider(geminiOnly, { requires: ['vision', 'documents'] }), 'gemini');

const both = createProviderRegistry({
  gemini: { apiKey: 'test-gemini-key', model: 'gemini-test', capabilities: { vision: true, search: true, streaming: true } },
  claude: { apiKey: 'test-claude-key', model: 'claude-test', capabilities: { streaming: true } }
});
assert.equal(selectProvider(both), 'gemini', 'Gemini remains the default when both providers are configured');
assert.equal(selectProvider(both, { requires: ['vision'] }), 'gemini');
assert.equal(selectProvider(createProviderRegistry({
  claude: { apiKey: 'test-claude-key', model: 'claude-test', capabilities: { streaming: true } }
}), { requires: ['vision'] }), null, 'provider without required capability must not be selected');
assert.equal(selectProvider(both, { requires: ['search'] }), 'gemini');
assert.equal(selectProvider(both, { requires: ['vision', 'documents'] }), null,
  'Claude must not be selected for attachments it cannot process');
assert.equal(selectProvider(both, { requires: ['text', 'streaming'] }), 'gemini');
assert.equal(selectProvider(createProviderRegistry({
  claude: { apiKey: 'test-claude-key', model: 'claude-test', capabilities: { text: true, streaming: true } }
}), { requires: ['text', 'streaming'] }), 'claude',
  'Claude remains eligible for text-only streaming requests when Gemini is unavailable');
assert.equal(selectProvider(both, { requires: ['unknown-capability'] }), null);

assert.equal(Object.isFrozen(both), true);
assert.equal(Object.isFrozen(both.gemini.capabilities), true);
assert.equal(both.gemini.model, 'gemini-test');
assert.equal(both.claude.enabled, true);
console.log('SAQR provider routing tests passed: defaults, capability filtering, fallback eligibility, and immutable registry.');
