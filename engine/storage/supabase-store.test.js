'use strict';

const assert = require('node:assert/strict');
const { SupabaseSnapshotStore, MAX_BYTES, buildKnowledgeSearchQuery } = require('./supabase-store');

(async () => {
  const snapshot = { version: 1, sources: [], index: { version: 1, documents: [] } };
  const calls = [];
  const store = new SupabaseSnapshotStore({
    url: 'https://example.supabase.co/', anonKey: 'public-key',
    accessToken: 'user-jwt', userId: '12345678-1234-4234-8234-123456789012',
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/rpc/save_saqr_knowledge_snapshot')) {
        return { ok: true, json: async () => ({ persistent: true, sources: 0, chunks: 0, indexed: false }) };
      }
      if (url.endsWith('/rpc/search_saqr_knowledge_v2')) {
        return { ok: true, json: async () => [{
          source_id: 'relevant-title', chunk_id: 'relevant-title::chunk-1', title: 'ذكاء اصطناعي - ويكيبيديا', url: 'https://example.org/ai',
          content: 'معلومة عربية كاملة من المقطع', content_length: 30, content_truncated: false, score: 0.1, updated_at: '2026-12-16T00:00:00Z'
        }, {
          source_id: 'relevant-title', chunk_id: 'relevant-title::chunk-2', title: 'ذكاء اصطناعي - ويكيبيديا', url: 'https://example.org/ai',
          content: 'مزيد من التفاصيل عن الذكاء الاصطناعي في جزء ثانٍ من الصفحة', content_length: 62, content_truncated: false, score: 0.08, updated_at: '2026-12-16T00:00:00Z'
        }, {
          source_id: 'generic-home', chunk_id: 'generic-home::chunk-1', title: 'ويكيبيديا الموسوعة الحرة', url: 'https://example.org/',
          content: 'ذكر عابر للموضوع', content_length: 17, content_truncated: false, score: 0.95, updated_at: '2026-12-16T00:00:00Z'
        }, {
          source_id: 'generic-events', chunk_id: 'generic-events::chunk-1', title: 'بوابة أحداث جارية', url: 'https://example.org/events',
          content: 'ذكر عابر للموضوع', content_length: 17, content_truncated: false, score: 0.1, updated_at: '2026-12-16T00:00:00Z'
        }, {
          source_id: 'strong-body', chunk_id: 'strong-body::chunk-1', title: 'دليل متخصص', url: 'https://example.org/guide',
          content: 'شرح التعلم الآلي والتعلم العميق والذكاء الاصطناعي', content_length: 52, content_truncated: false, score: 0.22, updated_at: '2026-12-16T00:00:00Z'
        }, {
          source_id: 'deep-learning', chunk_id: 'deep-learning::chunk-1', title: 'تعلم عميق - ويكيبيديا', url: 'https://ar.wikipedia.org/wiki/تعلم_عميق',
          content: 'التعلم العميق هو أحد فروع تعلم الآلة، ويعتمد على الشبكات العصبية متعددة الطبقات.', content_length: 82, content_truncated: false, score: 0.18, updated_at: '2026-12-16T00:00:00Z'
        }] };
      }
      if (url.endsWith('/rpc/get_saqr_knowledge_stats')) {
        return { ok: true, json: async () => ({ sources: 7, chunks: 297 }) };
      }
      throw new Error('Unexpected Supabase URL: ' + url);
    }
  });

  assert.equal(MAX_BYTES, 100 * 1024 * 1024);
  const saved = await store.save(snapshot);
  assert.equal(saved.persistent, true);
  assert.equal(saved.sources, 0);
  assert.equal(saved.indexed, false);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/rpc/save_saqr_knowledge_snapshot'));
  assert.equal(calls[0].options.headers.authorization, 'Bearer user-jwt');
  assert.deepEqual(JSON.parse(calls[0].options.body), { snapshot_data: snapshot });

  assert.equal(buildKnowledgeSearchQuery('ابحث في معرفتي المحفوظة عن الذكاء الاصطناعي، واشرح أهم المعلومات مع ذكر المصادر وروابطها.'), 'الذكاء ذكاء الاصطناعي اصطناعي');
  const quoteRequest = 'استخرج لي اقتباسًا حرفيًا من صفحة «التعلّم العميق» المحفوظة في معرفة صقر، واعرض اسم المصدر ورابطه. لا تستخدم معلوماتك العامة، وإذا لم تجد نصًا محفوظًا فقل ذلك بوضوح';
  assert.equal(buildKnowledgeSearchQuery(quoteRequest), 'التعلم تعلم العميق عميق');
  const exactUserQuoteRequest = 'استخرج لي اقتباساً حرفياً من قاعدة معرفة صقر عن التعلم العميق، واذكر اسم المصدر ورابطه. لا تستخدم معلوماتك العامة.';
  assert.equal(buildKnowledgeSearchQuery(exactUserQuoteRequest), 'التعلم تعلم العميق عميق');
  const longKnowledgeRequest = 'اشرح لي مفهوم التعلم العميق اعتمادًا على المعلومات المحفوظة في معرفة صقر، واذكر اسم المصدر ورابطه، واعرض اقتباسًا حرفيًا من النص المسترجع.';
  assert.ok(buildKnowledgeSearchQuery(longKnowledgeRequest).includes('مفهوم'));
  const longRequestResults = await store.search(longKnowledgeRequest, { limit: 4 });
  assert.ok(longRequestResults.some(item => item.source_id === 'deep-learning'), 'expanded Arabic query terms must not inflate relevance threshold');
  const verboseQuery = 'اشرح التعلم العميق مع معلومات عن الاقتصاد والسياسة والرياضة والتاريخ والجغرافيا والكيمياء والفيزياء والفلسفة والفنون واللغات';
  const fallbackResults = await store.search(verboseQuery, { limit: 4 });
  assert.ok(fallbackResults.some(item => item.source_id === 'deep-learning'), 'title-matched FTS results must survive strict filtering for verbose prompts');
  const results = await store.search('ابحث في معرفتي المحفوظة عن الذكاء الاصطناعي، واشرح أهم المعلومات مع ذكر المصادر وروابطها.', { limit: 4 });
  assert.equal(results.length, 3);
  assert.deepEqual(results.map(item => item.source_id), ['relevant-title', 'relevant-title', 'strong-body']);
  assert.equal(results[1].chunk_id, 'relevant-title::chunk-2');
  assert.equal(results[0].citation, '[ذكاء اصطناعي - ويكيبيديا](https://example.org/ai)');
  assert.equal(results[0].evidence_id, 'relevant-title:relevant-title::chunk-1');
  assert.equal(results[0].chunk_id, 'relevant-title::chunk-1');
  assert.equal(results[0].evidence_text, 'معلومة عربية كاملة من المقطع');
  assert.equal(results[0].quoteable, true);
  assert.equal(results[0].content_truncated, false);
  assert.ok(calls[1].url.endsWith('/rpc/search_saqr_knowledge_v2'));
  assert.equal(calls[1].options.headers.authorization, 'Bearer user-jwt');
  assert.equal(JSON.parse(calls[1].options.body).result_limit, 12);

  const stats = await store.stats();
  assert.deepEqual(stats, { sources: 7, chunks: 297 });
  assert.ok(calls[4].url.endsWith('/rpc/get_saqr_knowledge_stats'));
  assert.equal(calls[4].options.headers.authorization, 'Bearer user-jwt');

  await assert.rejects(() => store.save({ version: 2 }), /Invalid SAQR/);
  assert.deepEqual(await store.search('  '), []);

  const nonEmptySnapshot = {
    version: 1,
    sources: [{ id: 'source-one', title: 'مصدر', url: 'https://example.org', sourceType: 'web' }],
    index: { version: 1, documents: [{ id: 'source-one::chunk-one', title: 'مصدر', url: 'https://example.org', text: 'محتوى قابل للبحث' }] }
  };
  const failedPersistenceStore = new SupabaseSnapshotStore({
    url: 'https://example.supabase.co', anonKey: 'public-key', accessToken: 'user-jwt',
    userId: '12345678-1234-4234-8234-123456789012',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ persistent: true, sources: 0, chunks: 0, indexed: false })
    })
  });
  await assert.rejects(
    () => failedPersistenceStore.save(nonEmptySnapshot),
    /persistence verification failed/
  );
  console.log('Supabase authenticated knowledge RPC tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
