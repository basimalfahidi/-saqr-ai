'use strict';

const assert = require('node:assert/strict');
const { createSaqrEngineXService } = require('./service');

(async () => {
  const service = createSaqrEngineXService();
  const listed = service.list();
  assert.equal(listed.ok, true);
  assert.equal(listed.count, 8);
  assert.ok(listed.capabilities.every(item => item.enabled && item.safety.includes('no-network')));

  const sum = await service.execute({ id: 'data.sum', input: { numbers: [2, 3, 5] } });
  assert.equal(sum.status, 200);
  assert.deepEqual(sum.body.output, { value: 10 });

  const invalid = await service.execute({ id: 'data.sum', input: { numbers: ['5'] } });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, 'INVALID_INPUT');

  const missing = await service.execute({ id: 'system.shell', input: {} });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'CAPABILITY_NOT_FOUND');

  const malformed = await service.execute({ id: '../shell', input: {} });
  assert.equal(malformed.status, 400);

  console.log('SAQR ENGINE X service tests passed');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
