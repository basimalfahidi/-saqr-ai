'use strict';
const assert = require('node:assert/strict');
const { toPublicProviderError } = require('../lib/provider-errors');

assert.deepEqual(toPublicProviderError({ status: 429 }, 'gemini'), {
  status: 429, message: 'وصل Gemini إلى حد الاستخدام أو الطلبات مؤقتاً. جرّب بعد قليل.'
});
assert.deepEqual(toPublicProviderError({ status: 429 }, 'claude'), {
  status: 429, message: 'وصل Claude إلى حد الاستخدام أو الطلبات مؤقتاً. جرّب بعد قليل.'
});
assert.equal(toPublicProviderError({ status: 401 }, 'gemini').status, 503);
assert.equal(toPublicProviderError({ status: 403 }, 'claude').status, 503);
assert.equal(toPublicProviderError({ status: 503 }, 'gemini').status, 503);
assert.equal(toPublicProviderError({ name: 'TimeoutError' }, 'gemini').status, 504);
assert.equal(toPublicProviderError({ name: 'AbortError' }, 'claude').status, 504);
assert.equal(toPublicProviderError({ status: 400 }, 'gemini').status, 502);
assert.equal(toPublicProviderError({ status: 429 }, 'gemini').message.includes('Claude'), false);
assert.equal(toPublicProviderError({ status: 429 }, 'claude').message.includes('Gemini'), false);
console.log('SAQR provider error tests passed: provider-specific quotas, auth, upstream outages, and timeouts.');
