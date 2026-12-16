'use strict';
const assert = require('node:assert/strict');
const { createDailyQuotaClient } = require('../lib/daily-quota');

(async () => {
  let calls = [];
  const client = createDailyQuotaClient({
    url: 'https://project.supabase.co/',
    anonKey: 'public-key',
    limit: 3,
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify([{ allowed: true, used: 2, quota_limit: 3, resets_at: '2026-12-17T00:00:00Z' }])
      };
    }
  });

  const consumed = await client.consume('user-access-token');
  assert.deepEqual(consumed, { allowed: true, used: 2, limit: 3, resetsAt: '2026-12-17T00:00:00Z' });
  assert.equal(calls[0].url, 'https://project.supabase.co/rest/v1/rpc/saqr_consume_daily_quota');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.apikey, 'public-key');
  assert.equal(calls[0].options.headers.authorization, 'Bearer user-access-token');
  assert.deepEqual(JSON.parse(calls[0].options.body), { p_limit: 3 });

  const usage = await client.get('user-access-token');
  assert.equal(usage.used, 2);
  assert.equal(usage.limit, 3);
  assert.equal(calls[1].url, 'https://project.supabase.co/rest/v1/rpc/saqr_get_daily_quota');

  const blocked = createDailyQuotaClient({
    url: 'https://project.supabase.co', anonKey: 'public-key',
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => JSON.stringify([{ allowed: false, used: 3, quota_limit: 3 }]) })
  });
  assert.equal((await blocked.consume('token')).allowed, false);

  const failed = createDailyQuotaClient({
    url: 'https://project.supabase.co', anonKey: 'public-key',
    fetchImpl: async () => ({ ok: false, status: 503, text: async () => JSON.stringify({ message: 'database unavailable' }) })
  });
  await assert.rejects(() => failed.consume('token'), error => error.status === 503 && /database unavailable/.test(error.message));

  const invalid = createDailyQuotaClient({
    url: 'https://project.supabase.co', anonKey: 'public-key',
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => '[]' })
  });
  await assert.rejects(() => invalid.get('token'), /invalid quota response/);

  const unconfigured = createDailyQuotaClient({ url: '', anonKey: '' });
  await assert.rejects(() => unconfigured.get('token'), /not configured/);

  console.log('SAQR durable quota client tests passed: atomic consume RPC, usage lookup, auth headers and fail-closed errors.');
})().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
