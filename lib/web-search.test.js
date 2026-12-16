'use strict';

const assert = require('node:assert/strict');
const { parseDuckDuckGoHtml, searchDuckDuckGo } = require('./web-search');

const html = `
<div class="result">
  <a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.org%2Fdeep-learning">Deep &amp; Deep Learning</a>
  <a class="result__snippet">A guide to <b>deep learning</b> and neural networks.</a>
</div>
<div class="result">
  <a class="result__a" href="https://example.net/ml">Machine Learning Guide</a>
  <div class="result__snippet">A practical introduction to machine learning.</div>
</div>
<div class="result">
  <a class="result__a" href="javascript:alert(1)">Unsafe result</a>
</div>`;
const results = parseDuckDuckGoHtml(html, 8);
assert.equal(results.length, 2);
assert.equal(results[0].title, 'Deep & Deep Learning');
assert.equal(results[0].url, 'https://example.org/deep-learning');
assert.match(results[0].snippet, /deep learning/);
assert.equal(results[1].url, 'https://example.net/ml');

(async () => {
  const result = await searchDuckDuckGo('machine learning', {
    fetchImpl: async (url, options) => ({
      ok: true,
      text: async () => html,
      requestUrl: url,
      requestOptions: options
    })
  });
  assert.equal(result.length, 2);
  console.log('SAQR web search fallback tests passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
