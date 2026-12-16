'use strict';

const DEFAULT_PRIORITY = Object.freeze(['gemini', 'claude']);

function createProviderRegistry(config = {}) {
  const providers = {};
  for (const name of DEFAULT_PRIORITY) {
    const source = config[name] || {};
    const capabilities = source.capabilities || {};
    providers[name] = Object.freeze({
      name,
      enabled: Boolean(source.apiKey),
      model: typeof source.model === 'string' ? source.model : '',
      capabilities: Object.freeze({
        text: capabilities.text !== false,
        vision: Boolean(capabilities.vision),
        documents: Boolean(capabilities.documents),
        search: Boolean(capabilities.search),
        streaming: Boolean(capabilities.streaming)
      })
    });
  }
  return Object.freeze(providers);
}

function selectProvider(registry, options = {}) {
  if (!registry || typeof registry !== 'object') return null;
  const required = Array.isArray(options.requires) ? options.requires : [];
  for (const name of DEFAULT_PRIORITY) {
    const candidate = registry[name];
    if (!candidate || !candidate.enabled) continue;
    if (required.every(capability => candidate.capabilities && candidate.capabilities[capability] === true)) return name;
  }
  return null;
}

module.exports = { createProviderRegistry, selectProvider };
