'use strict';

const ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

function assertJsonValue(value, path = '$', depth = 0) {
  if (depth > 12) throw new TypeError(path + ' exceeds maximum JSON depth');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError(path + ' must contain finite numbers');
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 1000) throw new TypeError(path + ' contains too many items');
    value.forEach((item, index) => assertJsonValue(item, path + '[' + index + ']', depth + 1));
    return;
  }
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError(path + ' must contain plain JSON values only');
  }
  for (const [key, child] of Object.entries(value)) {
    if (DANGEROUS_KEYS.has(key)) throw new TypeError(path + ' contains a forbidden property');
    assertJsonValue(child, path + '.' + key, depth + 1);
  }
}

function cloneJson(value, path) {
  assertJsonValue(value, path);
  return JSON.parse(JSON.stringify(value));
}

class CapabilityRegistry {
  constructor() {
    this.capabilities = new Map();
  }

  register(definition, handler) {
    if (!definition || typeof definition !== 'object') throw new TypeError('Capability definition is required');
    const id = typeof definition.id === 'string' ? definition.id.trim() : '';
    if (!ID_PATTERN.test(id)) throw new TypeError('Capability id is invalid');
    if (this.capabilities.has(id)) throw new Error('Capability already registered: ' + id);
    if (typeof handler !== 'function') throw new TypeError('Capability handler must be a function');
    for (const field of ['domain', 'description', 'version']) {
      if (typeof definition[field] !== 'string' || !definition[field].trim()) {
        throw new TypeError('Capability ' + field + ' is required');
      }
    }
    if (!definition.inputSchema || typeof definition.inputSchema !== 'object' ||
        !definition.outputSchema || typeof definition.outputSchema !== 'object') {
      throw new TypeError('Capability input and output schemas are required');
    }

    const limits = {
      maxInputBytes: Math.min(65536, Math.max(256, Number(definition.limits?.maxInputBytes) || 16384)),
      maxOutputBytes: Math.min(65536, Math.max(256, Number(definition.limits?.maxOutputBytes) || 16384)),
      maxExecutionMs: Math.min(10000, Math.max(25, Number(definition.limits?.maxExecutionMs) || 1000))
    };
    const metadata = cloneJson({
      id,
      domain: definition.domain.trim(),
      description: definition.description.trim(),
      version: definition.version.trim(),
      inputSchema: definition.inputSchema,
      outputSchema: definition.outputSchema,
      safety: Array.isArray(definition.safety) ? definition.safety : [],
      dependencies: Array.isArray(definition.dependencies) ? definition.dependencies : [],
      limits,
      enabled: definition.enabled !== false
    }, 'capability');
    deepFreeze(metadata);
    this.capabilities.set(id, { metadata, handler });
    return metadata;
  }

  get(id) {
    return this.capabilities.get(id) || null;
  }

  list(options = {}) {
    const domain = typeof options.domain === 'string' ? options.domain : null;
    return [...this.capabilities.values()]
      .map(item => item.metadata)
      .filter(item => !domain || item.domain === domain)
      .filter(item => options.includeDisabled === true || item.enabled)
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  get size() {
    return this.capabilities.size;
  }
}

module.exports = { CapabilityRegistry, assertJsonValue, cloneJson };
