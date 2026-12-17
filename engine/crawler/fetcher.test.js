'use strict';
const assert = require('node:assert/strict');
const { crawl, extractHtml, makeOptions, safeRequest } = require('./fetcher');

const page = extractHtml('<html><head><title>اختبار &amp; صقر</title><link rel="canonical" href="/article"></head><body><nav>تجاهل</nav><h1>المحتوى المهم</h1><script>secret()</script><a href="/next">التالي</a></body></html>', 'https://example.com/');
assert.equal(page.title, 'اختبار & صقر');
assert.match(page.text, /المحتوى المهم/);
assert.doesNotMatch(page.text, /secret|تجاهل/);
assert.equal(page.canonical, 'https://example.com/article');
const externalCanonical = extractHtml('<link rel="canonical" href="https://evil.example/forged">', 'https://example.com/page');
assert.equal(externalCanonical.canonical, 'https://example.com/page');
assert.deepEqual(page.links, ['https://example.com/next']);
assert.throws(() => makeOptions({ maxPages: 101 }));
assert.equal(makeOptions().maxBytes, 5 * 1024 * 1024);
assert.equal(makeOptions({ maxBytes: 5 * 1024 * 1024 }).maxBytes, 5 * 1024 * 1024);

(async () => {
  let requested = false;
  await assert.rejects(() => safeRequest('https://8.8.8.8/', {
    ...makeOptions(), beforeRequest: async () => false,
    requestOnce: async () => { requested = true; return { status: 200, headers: {}, body: '' }; }
  }), /policy rejected/);
  assert.equal(requested, false);
})().catch(error => { console.error(error); process.exitCode = 1; });

(async () => {
  const calls = [];
  const fake = async (url) => {
    calls.push(url);
    if (url.endsWith('/robots.txt')) return { url: new URL(url), response: { status: 200, headers: {}, body: 'User-agent: *\nDisallow: /blocked' } };
    return { url: new URL(url), response: { status: 200, headers: { 'content-type': 'text/html' }, body: '<title>صفحة</title><p>هذا محتوى تجريبي كاف للاختبار ويحتوي على تفاصيل إضافية كثيرة لقياس فهرسة محرك صقر للبحث</p><a href="/next">next</a>' } };
  };
  const result = await crawl('https://example.com/', { safeRequest: fake, perHostDelayMs: 0, maxPages: 3 });
  assert.equal(result.indexed, 2);
  assert.equal(calls.filter(x => x.endsWith('/robots.txt')).length, 1);
  console.log('crawler fetcher tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });


(async () => {
  let pageRequested = false;
  const unavailable = await crawl('https://example.com/', {
    perHostDelayMs: 0,
    safeRequest: async url => {
      if (url.endsWith('/robots.txt')) return { url: new URL(url), response: { status: 503, headers: {}, body: 'temporarily unavailable' } };
      pageRequested = true;
      return { url: new URL(url), response: { status: 200, headers: { 'content-type': 'text/html' }, body: '<title>Should not crawl</title><p>This page must not be fetched when robots is unavailable.</p>' } };
    }
  });
  assert.equal(unavailable.indexed, 0);
  assert.equal(unavailable.diagnostics.robotsFetchFailures, 1);
  assert.match(unavailable.diagnostics.errors.join(' '), /robots\.txt returned HTTP 503/);
  assert.equal(pageRequested, false);

  const networkFailure = await crawl('https://example.org/', {
    perHostDelayMs: 0,
    safeRequest: async () => { throw new Error('simulated DNS failure'); }
  });
  assert.equal(networkFailure.indexed, 0);
  assert.equal(networkFailure.diagnostics.robotsFetchFailures, 1);
  assert.match(networkFailure.diagnostics.errors.join(' '), /robots\.txt fetch failed: simulated DNS failure/);
  console.log('robots failure diagnostics tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
