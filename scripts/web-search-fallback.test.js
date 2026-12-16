'use strict';
const assert = require('node:assert/strict');
const { parseDuckDuckGoHtml } = require('../lib/web-search-fallback');

const html = `
<div class="result">
  <a class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fnews">عنوان &amp; خبر</a>
  <a class="result__snippet">ملخص &lt;b&gt;مهم&lt;/b&gt; للنتيجة</a>
</div>
<div class="result">
  <a class="result__a" href="https://example.org/article">مصدر ثان</a>
  <a class="result__snippet">تفاصيل أخرى</a>
</div>`;
const results = parseDuckDuckGoHtml(html);
assert.equal(results.length, 2);
assert.equal(results[0].title, 'عنوان & خبر');
assert.equal(results[0].url, 'https://example.com/news');
assert.equal(results[0].snippet, 'ملخص مهم للنتيجة');
assert.equal(parseDuckDuckGoHtml('<html>no results</html>').length, 0);
assert.equal(parseDuckDuckGoHtml('<a class="result__a" href="http://example.com">غير آمن</a>').length, 0);
console.log('Web search fallback tests passed: redirect unwrapping, HTML decoding, HTTPS-only URLs, and empty results.');
