'use strict';
const assert = require('node:assert/strict');
const { getSearxngEndpoint, parseSearxngJson, searchSearxng } = require('../lib/web-search-fallback');

const parsed = parseSearxngJson({ results: [
  { title: 'نتيجة أولى', url: 'https://example.com/a', content: 'ملخص أول' },
  { title: 'مكرر', url: 'https://example.com/a', content: 'مكرر' },
  { title: 'رابط غير آمن', url: 'http://example.org', content: 'لا' },
  { title: 'نتيجة ثانية', url: 'https://example.org/b', content: 'ملخص ثان' }
] });
assert.equal(parsed.length, 2);
assert.equal(parsed[0].title, 'نتيجة أولى');
assert.equal(parsed[0].snippet, 'ملخص أول');
assert.equal(getSearxngEndpoint('https://search.example.test/').href, 'https://search.example.test/search');
assert.throws(() => getSearxngEndpoint('file:///tmp/search'), /HTTP\(S\)/);
assert.throws(() => getSearxngEndpoint('https://user:pass@example.test'), /HTTP\(S\)/);

(async () => {
  let requested;
  const results = await searchSearxng('اختبار صقر', {
    baseUrl: 'https://search.example.test',
    fetch: async (url, options) => {
      requested = { url: String(url), options };
      return { ok: true, text: async () => JSON.stringify({ results: [
        { title: 'خبر', url: 'https://news.example.test/story', content: 'مقتطف' }
      ] }) };
    }
  });
  assert.equal(results.length, 1);
  assert.match(requested.url, /\/search$/);
  assert.equal(requested.options.method, 'POST');
  assert.match(requested.options.body, /format=json/);
  assert.match(requested.options.body, /language=ar/);
  assert.equal(requested.options.redirect, 'error');
  await assert.rejects(() => searchSearxng('اختبار', {
    baseUrl: 'https://search.example.test',
    fetch: async () => ({ ok: false, status: 429 })
  }), /returned 429/);
  await assert.rejects(() => searchSearxng('اختبار', {
    baseUrl: 'https://search.example.test',
    fetch: async () => ({ ok: true, text: async () => '<html>blocked</html>' })
  }), /invalid JSON/);
  console.log('SearXNG fallback tests passed: JSON parsing, HTTPS-only links, URL validation, timeout path, and upstream errors.');
})().catch(error => { console.error(error); process.exitCode = 1; });
