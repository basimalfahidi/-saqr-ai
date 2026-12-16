'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { SaqrEngine } = require('./runtime');

(async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'saqr-e2e-'));
  try {
    const requests = [];
    const safeRequest = async input => {
      const url = new URL(input);
      requests.push(url.pathname);
      if (url.pathname === '/robots.txt') {
        return { url, response: { status: 200, headers: {}, body: 'User-agent: *\\nAllow: /' } };
      }
      if (url.pathname === '/') {
        return {
          url,
          response: {
            status: 200,
            headers: { 'content-type': 'text/html; charset=utf-8' },
            body: '<html><head><title>بوابة صقر</title></head><body><h1>محرك بحث صقر</h1><p>هذه صفحة تجريبية تشرح فهرسة المحتوى العربي واسترجاع المعلومات من صفحات الويب.</p><a href="/space">معلومات الفضاء</a></body></html>'
          }
        };
      }
      if (url.pathname === '/space') {
        return {
          url,
          response: {
            status: 200,
            headers: { 'content-type': 'text/html; charset=utf-8' },
            body: '<html><head><title>معلومات الفضاء</title></head><body><h1>الكواكب والمجرات</h1><p>يتميز كوكب المريخ بلونه الأحمر بسبب أكاسيد الحديد على سطحه وتوجد حوله أقمار طبيعية.</p></body></html>'
          }
        };
      }
      throw new Error('Unexpected test URL: ' + url.pathname);
    };

    const engine = new SaqrEngine({ storageDirectory: directory });
    const crawlResult = await engine.crawl('https://saqr.test/', {
      safeRequest,
      perHostDelayMs: 0,
      maxPages: 5,
      maxDepth: 1
    });
    assert.equal(crawlResult.indexed, 2, 'crawler should index both same-origin pages');
    assert.equal(crawlResult.sources, 2, 'knowledge engine should contain both sources');
    assert.ok(requests.includes('/robots.txt'), 'crawler should check robots.txt');

    const liveResults = await engine.search('المريخ الأحمر');
    assert.equal(liveResults.length, 1, 'Arabic query should retrieve the matching page');
    assert.equal(liveResults[0].title, 'معلومات الفضاء');
    assert.equal(liveResults[0].url, 'https://saqr.test/space');
    assert.ok(liveResults[0].citation.includes('https://saqr.test/space'));

    const restoredEngine = new SaqrEngine({ storageDirectory: directory });
    const restoredResults = await restoredEngine.search('المريخ الأحمر');
    assert.equal(restoredResults.length, 1, 'results should survive save and reload');
    assert.equal(restoredResults[0].source_id, liveResults[0].source_id);

    const context = await restoredEngine.answerContext('المريخ الأحمر');
    assert.ok(context.context.includes('معلومات الفضاء'));
    assert.equal(context.sources[0].url, 'https://saqr.test/space');

    console.log('SAQR end-to-end test passed: crawl -> Arabic index -> source citation -> persistent reload -> answer context');
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
