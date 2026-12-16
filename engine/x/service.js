'use strict';

const { createSaqrEngineX } = require('./index');

const PUBLIC_FIELDS = ['id', 'domain', 'description', 'version', 'inputSchema', 'outputSchema', 'safety', 'limits', 'enabled'];

function createSaqrEngineXService(options = {}) {
  const engine = createSaqrEngineX({
    maxInputBytes: 16384,
    maxOutputBytes: 16384,
    maxExecutionMs: 1500,
    ...options
  });

  return {
    list(domain) {
      const capabilities = engine.listCapabilities({ domain })
        .map(item => Object.fromEntries(PUBLIC_FIELDS.map(key => [key, item[key]])));
      return { ok: true, count: capabilities.length, capabilities };
    },
    async execute(body) {
      if (!body || typeof body !== 'object' || Array.isArray(body) ||
          typeof body.id !== 'string' || !/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/.test(body.id) ||
          !Object.prototype.hasOwnProperty.call(body, 'input')) {
        return { status: 400, body: { ok: false, error: 'طلب تنفيذ القدرة غير صالح.' } };
      }
      const result = await engine.execute(body.id, body.input, { timeoutMs: 1500 });
      return { status: result.ok ? 200 : result.error.code === 'CAPABILITY_NOT_FOUND' ? 404 : 400, body: result };
    },
    stats() {
      return engine.getStats();
    }
  };
}

module.exports = { createSaqrEngineXService };
