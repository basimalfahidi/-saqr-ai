'use strict';

const assert = require('node:assert/strict');
const { BUILTIN_KNOWLEDGE_SOURCES, seedBuiltinKnowledge } = require('./builtin-sources');

(async () => {
  assert.equal(BUILTIN_KNOWLEDGE_SOURCES.length, 1);
  assert.match(BUILTIN_KNOWLEDGE_SOURCES[0].url, /ar\.wikipedia\.org\/wiki\//);

  let crawls = 0;
  const engine = {
    knowledge: { sources: new Map() },
    async crawl(url, options) {
      crawls++;
      assert.equal(url, BUILTIN_KNOWLEDGE_SOURCES[0].url);
      assert.equal(options.maxPages, 1);
      assert.equal(options.maxDepth, 0);
      this.knowledge.sources.set('deep-learning', {
        id: 'deep-learning',
        title: 'التعلّم العميق',
        url: 'https://ar.wikipedia.org/wiki/تعلم_عميق'
      });
      return { indexed: 1, startUrl: url, diagnostics: {} };
    }
  };

  const first = await seedBuiltinKnowledge(engine);
  assert.equal(first[0].status, 'indexed');
  const second = await seedBuiltinKnowledge(engine);
  assert.equal(second[0].status, 'already_indexed');
  assert.equal(crawls, 1);

  const failingEngine = {
    knowledge: { sources: new Map() },
    async crawl(url) {
      return { indexed: 0, startUrl: url, diagnostics: { blockedByRobots: 1, failedRequests: 0 } };
    }
  };
  await assert.rejects(
    () => seedBuiltinKnowledge(failingEngine),
    /Built-in knowledge source was not indexed:.*blockedByRobots/
  );
  console.log('Built-in knowledge source tests passed');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
