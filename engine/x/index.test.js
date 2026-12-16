'use strict';

const assert = require('node:assert/strict');
const { createSaqrEngineX, CapabilityRegistry } = require('./index');

(async () => {
  const engine = createSaqrEngineX();
  assert.equal(engine.listCapabilities().length, 8, 'eight real built-in capabilities should be registered');
  assert.equal(engine.listCapabilities({ domain: 'language' }).length, 5);
  assert.equal((await engine.execute('text.normalize-arabic', { text: 'إِنَّ الذكاءَ الاصْطِنَاعِيّ' })).output.text, 'ان الذكاء الاصطناعي');
  assert.deepEqual((await engine.execute('text.tokenize', { text: 'صقر يبحث عن المعرفة' })).output.tokens, ['صقر', 'يبحث', 'المعرفه']);
  assert.equal((await engine.execute('text.word-count', { text: 'صقر يبحث عن المعرفة' })).output.count, 4);
  assert.deepEqual((await engine.execute('data.sum', { numbers: [10, 20, 30] })).output, { value: 60 });
  assert.deepEqual((await engine.execute('data.average', { numbers: [2, 4, 6] })).output, { value: 4, count: 3 });
  assert.deepEqual((await engine.execute('data.min-max', { numbers: [9, -2, 5] })).output, { min: -2, max: 9, count: 3 });
  assert.equal((await engine.execute('text.similarity-jaccard', { left: 'الذكاء الاصطناعي', right: 'الذكاء الاصطناعي' })).output.score, 1);
  assert.equal((await engine.execute('text.extract-keywords', { text: 'صقر صقر معرفة بحث بحث بحث', limit: 2 })).output.keywords[0].word, 'بحث');

  assert.equal((await engine.execute('not.registered', {})).error.code, 'CAPABILITY_NOT_FOUND');
  assert.equal((await engine.execute('data.sum', { numbers: [1, Infinity] })).error.code, 'INVALID_INPUT');
  assert.equal((await engine.execute('data.sum', { numbers: [] })).error.code, 'INVALID_INPUT');
  assert.equal((await engine.execute('data.sum', {})).error.code, 'INVALID_INPUT');

  const restricted = createSaqrEngineX({ allowedDomains: ['data'] });
  assert.equal((await restricted.execute('text.word-count', { text: 'اختبار' })).error.code, 'DOMAIN_NOT_ALLOWED');
  assert.equal((await restricted.execute('data.sum', { numbers: [1, 2] })).ok, true);

  const registry = new CapabilityRegistry();
  assert.throws(() => registry.register({ id: 'bad id' }, () => ({})), /id is invalid/);
  registry.register({
    id: 'test.slow', domain: 'test', description: 'Timeout test', version: '1.0.0',
    inputSchema: { type: 'object', required: ['value'], properties: { value: { type: 'string' } } },
    outputSchema: { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' } } },
    limits: { maxExecutionMs: 25 }
  }, () => new Promise(resolve => setTimeout(() => resolve({ ok: true }), 100)));
  const timed = createSaqrEngineX({ registry, registerBuiltins: false });
  assert.equal((await timed.execute('test.slow', {})).error.code, 'INVALID_INPUT');
  assert.equal((await timed.execute('test.slow', { value: 'x' })).error.code, 'EXECUTION_TIMEOUT');

  const stats = engine.getStats();
  assert.ok(stats.executed >= 10);
  assert.ok(stats.succeeded >= 8);
  assert.ok(stats.failed >= 3);
  console.log('SAQR ENGINE X tests passed: registry, built-ins, schema validation, policy, timeout, and metrics.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
