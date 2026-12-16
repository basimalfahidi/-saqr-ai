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

function validateSchema(value, schema, path = '$') {
  if (!schema || typeof schema !== 'object') return;
  const type = schema.type;
  if (type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(path + ' must be an object');
    for (const key of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) throw new TypeError(path + '.' + key + ' is required');
    }
    for (const [key, child] of Object.entries(schema.properties || {})) {
      if (Object.prototype.hasOwnProperty.call(value, key)) validateSchema(value[key], child, path + '.' + key);
    }
  } else if (type === 'array') {
    if (!Array.isArray(value)) throw new TypeError(path + ' must be an array');
    if (Number.isInteger(schema.minItems) && value.length < schema.minItems) throw new TypeError(path + ' has too few items');
    if (Number.isInteger(schema.maxItems) && value.length > schema.maxItems) throw new TypeError(path + ' has too many items');
    if (schema.items) value.forEach((item, index) => validateSchema(item, schema.items, path + '[' + index + ']'));
  } else if (type === 'string') {
    if (typeof value !== 'string') throw new TypeError(path + ' must be a string');
    if (Number.isInteger(schema.maxLength) && value.length > schema.maxLength) throw new TypeError(path + ' is too long');
    if (Number.isInteger(schema.minLength) && value.length < schema.minLength) throw new TypeError(path + ' is too short');
  } else if (type === 'number' || type === 'integer') {
    if (typeof value !== 'number' || !Number.isFinite(value) || (type === 'integer' && !Number.isInteger(value))) {
      throw new TypeError(path + ' must be a finite ' + type);
    }
    if (typeof schema.minimum === 'number' && value < schema.minimum) throw new TypeError(path + ' is below minimum');
    if (typeof schema.maximum === 'number' && value > schema.maximum) throw new TypeError(path + ' is above maximum');
  } else if (type === 'boolean' && typeof value !== 'boolean') {
    throw new TypeError(path + ' must be a boolean');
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

module.exports = { CapabilityRegistry, assertJsonValue, cloneJson, validateSchema };
