'use strict';
const assert = require('node:assert/strict');
const { parseRobots, isAllowed, evaluateRobotsResponse } = require('./robots');

const p = parseRobots([
  'User-agent: *',
  'Disallow: /private',
  'Allow: /private/public$',
  'Crawl-delay: 2',
  'Sitemap: https://example.com/sitemap.xml',
  '',
  'User-agent: SAQRBot',
  'Disallow: /internal*',
  'Allow: /internal/open$'
].join('\n'));

// The specific SAQRBot group takes precedence over the wildcard group.
assert.equal(isAllowed('/private/a', p), true);
assert.equal(isAllowed('/private/public', p), true);
assert.equal(isAllowed('/internal/secret', p), false);
assert.equal(isAllowed('/internal/open', p), true);
assert.equal(p.crawlDelay, null);

const wildcard = parseRobots('User-agent: *\nDisallow: /private\nCrawl-delay: 2');
assert.equal(isAllowed('/private/a', wildcard), false);
assert.equal(wildcard.crawlDelay, 2);
assert.deepEqual(p.sitemaps, ['https://example.com/sitemap.xml']);

const denied = evaluateRobotsResponse(503, '', 'SAQRBot');
assert.equal(denied.ok, false);
assert.equal(isAllowed('/anything', denied.policy), false);
assert.equal(evaluateRobotsResponse(200, 'User-agent: *\nDisallow: /x').ok, true);
assert.throws(() => parseRobots('x'.repeat(600000)));
console.log('robots policy tests passed');
