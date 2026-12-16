'use strict';

const assert = require('node:assert/strict');
const { crawl } = require('../engine/crawler/fetcher');
const { SaqrKnowledgeEngine } = require('../engine/knowledge/pipeline');

async function main() {
  const target = process.env.SAQR_LIVE_CRAWL_URL || 'https://www.iana.org/domains/reserved';
  const knowledge = new SaqrKnowledgeEngine();
  const errors = [];
  const result = await crawl(target, {
    maxPages: 1,
    maxDepth: 0,
    maxBytes: 1024 * 1024,
    timeoutMs: 12000,
    maxRedirects: 2,
    perHostDelayMs: 0,
    knowledgeEngine: knowledge,
    onError: event => errors.push({ url: event.url, error: event.error })
  });

  assert.equal(result.indexed, 1, 'Expected exactly one live page to be indexed');
  assert.equal(knowledge.sourceCount, 1, 'Expected one source in the knowledge engine');
  assert.ok(knowledge.chunkCount >= 1, 'Expected at least one searchable chunk');
  const indexed = knowledge.search('IANA reserved domains', { limit: 3 });
  assert.ok(indexed.length >= 1, 'Expected search to retrieve the crawled source');
  assert.equal(indexed[0].url, result.documents[0].url, 'Search result should cite the crawled page');

  console.log(JSON.stringify({
    outcome: 'passed',
    target,
    fetched: result.fetched,
    indexed: result.indexed,
    chunks: knowledge.chunkCount,
    resultTitle: indexed[0].title,
    resultUrl: indexed[0].url,
    errors
  }, null, 2));
}

main().catch(error => {
  console.error('SAQR live crawler smoke failed:', error.stack || error);
  process.exitCode = 1;
});
