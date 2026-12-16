'use strict';

const { CapabilityRegistry } = require('./registry');
const { SaqrEngineX } = require('./runtime');
const { addBuiltins } = require('./builtins');

function createSaqrEngineX(options = {}) {
  const registry = options.registry || new CapabilityRegistry();
  if (options.registerBuiltins !== false) addBuiltins(registry);
  return new SaqrEngineX({ ...options, registry });
}

module.exports = { createSaqrEngineX, CapabilityRegistry, SaqrEngineX, addBuiltins };
