'use strict';
const assert = require('node:assert/strict');
const { getBearerToken, verifySupabaseBearer } = require('../lib/security');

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
  console.log('SAQR security tests passed: bearer parsing and verified Supabase authentication.');
})().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
