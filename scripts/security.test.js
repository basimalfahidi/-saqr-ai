'use strict';
const assert = require('node:assert/strict');
const { createDailyLimiter, getTrustedClientIp, getBearerToken } = require('../lib/security');

const fixedClock = () => new Date('2026-12-15T12:00:00.000Z');
const limiter = createDailyLimiter(2, fixedClock);
assert.equal(limiter.isLimited('user-a', '203.0.113.1'), false);
assert.equal(limiter.isLimited('user-a', '203.0.113.9'), false, 'same user must share one quota across IP changes');
assert.equal(limiter.isLimited('user-a', '203.0.113.1'), true, 'third request must exceed the per-user limit');
assert.equal(limiter.getUsed('user-a', '203.0.113.1'), 2);
assert.equal(limiter.isLimited('user-b', '203.0.113.1'), false, 'different users must have independent quotas');

const ipLimiter = createDailyLimiter(1, fixedClock);
assert.equal(ipLimiter.isLimited('', '198.51.100.7'), false);
assert.equal(ipLimiter.isLimited('', '198.51.100.7'), true, 'unauthenticated fallback must be keyed by IP');

assert.equal(getTrustedClientIp({
  headers: { 'x-forwarded-for': '198.51.100.11, 203.0.113.22' },
  socket: { remoteAddress: '127.0.0.1' }
}), '203.0.113.22', 'use the last valid forwarded IP, not the first');
assert.equal(getTrustedClientIp({
  headers: { 'x-forwarded-for': 'forged, 203.0.113.33' },
  socket: { remoteAddress: '127.0.0.1' }
}), '203.0.113.33');

assert.equal(getBearerToken('Bearer valid-token'), 'valid-token');
assert.equal(getBearerToken('Basic invalid-token'), '');
assert.equal(getBearerToken('Bearer ' + 'x'.repeat(8193)), '', 'oversized bearer tokens must be rejected');
assert.equal(getBearerToken(undefined), '');

console.log('SAQR security tests passed: per-user/IP limits, final forwarded IP and bearer authentication parsing.');
