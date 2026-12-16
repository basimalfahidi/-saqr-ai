'use strict';

const assert = require('node:assert/strict');
const { SupabaseSnapshotStore, MAX_BYTES } = require('./supabase-store');

(async () => {
  const snapshot = { version: 1, sources: [], index: { version: 1, documents: [] } };
  const calls = [];
  const store = new SupabaseSnapshotStore({
    url: 'https://example.supabase.co/', anonKey: 'public-key',
    accessToken: 'user-jwt', userId: '12345678-1234-4234-8234-123456789012',
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/rpc/save_saqr_knowledge_snapshot')) return { ok: true, json: async () => ({ persistent: true, sources: 0, chunks: 0, indexed: false }) };
      if (url.endsWith('/rpc/search_saqr_knowledge')) return { ok: true, json: async () => [{ source_id: 'source-1', title: 'دليل صقر', url: 'https://example.org/guide', snippet: 'معلومة عربية', score: 0.75, updated_at: '2026-12-16T00:00:00Z' }] };
      throw new Error('Unexpected Supabase URL: ' + url);
    }
  });
  assert.equal(MAX_BYTES, 100 * 1024 * 1024);
  assert.deepEqual(await store.load(), snapshot);
  const saved = await store.save(snapshot);
  assert.equal(saved.persistent, true);
  assert.equal(saved.sources, 0);\n  assert.equal(saved.indexed, false);
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /user_id=eq\.12345678/);
  assert.equal(calls[0].options.headers.authorization, 'Bearer user-jwt');
  const payload = JSON.parse(calls[1].options.body);
  assert.equal(payload.user_id, '12345678-1234-4234-8234-123456789012');
  assert.deepEqual(payload.snapshot, snapshot);
  await assert.rejects(() => store.save({ version: 2 }), /Invalid SAQR/);
  console.log('Supabase authenticated knowledge RPC tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
