'use strict';

const { assertJsonValue, validateSchema } = require('./registry');

function byteLength(value) {
  return Buffer.byteLength(JSON.stringify(value), 'utf8');
}

class SaqrEngineX {
  constructor(options = {}) {
    if (!options.registry || typeof options.registry.get !== 'function') {
      throw new TypeError('A capability registry is required');
    }
    this.registry = options.registry;
    this.policy = {
      allowedDomains: Array.isArray(options.allowedDomains) ? new Set(options.allowedDomains) : null,
      maxInputBytes: Math.min(65536, Math.max(256, Number(options.maxInputBytes) || 32768)),
      maxOutputBytes: Math.min(65536, Math.max(256, Number(options.maxOutputBytes) || 32768)),
      maxExecutionMs: Math.min(10000, Math.max(25, Number(options.maxExecutionMs) || 3000))
    };
    this.metrics = { executed: 0, succeeded: 0, failed: 0, timedOut: 0 };
  }

  listCapabilities(options = {}) {
    return this.registry.list(options);
  }

  getStats() {
    return { registered: this.registry.size, ...this.metrics };
  }

  async execute(id, input, options = {}) {
    const record = this.registry.get(id);
    if (!record) return this._failure(id, 'CAPABILITY_NOT_FOUND', 'القدرة المطلوبة غير مسجلة.');
    const meta = record.metadata;
    if (!meta.enabled) return this._failure(id, 'CAPABILITY_DISABLED', 'هذه القدرة غير مفعلة.');
    if (this.policy.allowedDomains && !this.policy.allowedDomains.has(meta.domain)) {
      return this._failure(id, 'DOMAIN_NOT_ALLOWED', 'مجال هذه القدرة غير مسموح به.');
    }

    let safeInput;
    try {
      assertJsonValue(input, '$input');
      validateSchema(input, meta.inputSchema, '$input');
      safeInput = JSON.parse(JSON.stringify(input));
      if (byteLength(safeInput) > Math.min(meta.limits.maxInputBytes, this.policy.maxInputBytes)) {
        return this._failure(id, 'INPUT_TOO_LARGE', 'حجم المدخلات أكبر من الحد المسموح.');
      }
    } catch (error) {
      return this._failure(id, 'INVALID_INPUT', error.message);
    }

    const timeoutMs = Math.min(
      meta.limits.maxExecutionMs,
      this.policy.maxExecutionMs,
      Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : this.policy.maxExecutionMs
    );
    const controller = new AbortController();
    const startedAt = Date.now();
    this.metrics.executed += 1;
    let timer;
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => record.handler(safeInput, {
          signal: controller.signal,
          requestId: typeof options.requestId === 'string' ? options.requestId.slice(0, 80) : null
        })),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            const error = new Error('Capability execution timed out');
            error.code = 'EXECUTION_TIMEOUT';
            reject(error);
          }, timeoutMs);
        })
      ]);
      assertJsonValue(result, '$output');
      validateSchema(result, meta.outputSchema, '$output');
      const output = JSON.parse(JSON.stringify(result));
      if (byteLength(output) > Math.min(meta.limits.maxOutputBytes, this.policy.maxOutputBytes)) {
        this.metrics.failed += 1;
        return this._failure(id, 'OUTPUT_TOO_LARGE', 'حجم المخرجات أكبر من الحد المسموح.');
      }
      this.metrics.succeeded += 1;
      return {
        ok: true,
        capability: id,
        version: meta.version,
        output,
        durationMs: Date.now() - startedAt
      };
    } catch (error) {
      this.metrics.failed += 1;
      if (error && error.code === 'EXECUTION_TIMEOUT') this.metrics.timedOut += 1;
      return this._failure(
        id,
        error && error.code === 'EXECUTION_TIMEOUT' ? 'EXECUTION_TIMEOUT' : 'EXECUTION_FAILED',
        error && error.code === 'EXECUTION_TIMEOUT' ? 'انتهت مهلة تنفيذ القدرة.' : 'تعذر تنفيذ القدرة.'
      );
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  _failure(id, code, message) {
    return { ok: false, capability: id, error: { code, message } };
  }
}

module.exports = { SaqrEngineX };
