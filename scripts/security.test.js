'use strict';
const assert = require('node:assert/strict');
const { createDailyLimiter, getTrustedClientIp, getBearerToken, verifySupabaseBearer } = require('../lib/security');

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

(async () => {
  const validUser = { id: '123e4567-e89b-42d3-a456-426614174000' };
  const verified = await verifySupabaseBearer('Bearer good-token', {
    url: 'https://example.supabase.co/',
    anonKey: 'public-anon-key',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://example.supabase.co/auth/v1/user');
      assert.equal(options.headers.authorization, 'Bearer good-token');
      assert.equal(options.headers.apikey, 'public-anon-key');
      return { ok: true, json: async () => validUser };
    }
  });
  assert.deepEqual(verified.user, validUser, 'valid Supabase session should return the verified user');
  assert.equal(verified.token, 'good-token');

  const rejected = await verifySupabaseBearer('Bearer expired-token', {
    url: 'https://example.supabase.co', anonKey: 'public-anon-key',
    fetchImpl: async () => ({ ok: false, json: async () => ({}) })
  });
  assert.equal(rejected.status, 401, 'Supabase must reject expired or invalid sessions');

  const invalidUser = await verifySupabaseBearer('Bearer malformed-user', {
    url: 'https://example.supabase.co', anonKey: 'public-anon-key',
    fetchImpl: async () => ({ ok: true, json: async () => ({ id: 'not-a-uuid' }) })
  });
  assert.equal(invalidUser.status, 401, 'user identity must be validated');

  const unconfigured = await verifySupabaseBearer('Bearer token', { url: '', anonKey: '' });
  assert.equal(unconfigured.status, 503, 'missing Supabase configuration must fail closed');
  console.log('SAQR auth verification tests passed: valid session, expired token, invalid user and missing configuration.');
})().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
console.log('SAQR security tests passed: per-user/IP limits, final forwarded IP and bearer authentication parsing.');
