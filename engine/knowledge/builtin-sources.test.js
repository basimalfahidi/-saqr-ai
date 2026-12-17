'use strict';

const assert = require('node:assert/strict');
const { SaqrKnowledgeEngine } = require('./pipeline');
const { BUILTIN_KNOWLEDGE_SOURCES, seedBuiltinKnowledge } = require('./builtin-sources');

(async () => {
  assert.equal(BUILTIN_KNOWLEDGE_SOURCES.length, 1);
  const source = BUILTIN_KNOWLEDGE_SOURCES[0];
  assert.match(source.url, /ar\.wikipedia\.org\/wiki\//);
  assert.ok(source.text.length > 500);
  assert.match(source.text, /المصدر المرجعي/);

  const knowledge = new SaqrKnowledgeEngine();
  let saves = 0;
  const engine = {
    knowledge,
    async save() {
      saves++;
      return { sources: knowledge.sourceCount, chunks: knowledge.chunkCount, persistent: true, indexed: true };
    }
  };

  const first = await seedBuiltinKnowledge(engine);
  assert.equal(first[0].status, 'indexed');
  assert.equal(first[0].persistent, true);
  assert.equal(knowledge.sourceCount, 1);
  assert.ok(knowledge.chunkCount > 0);
  assert.ok(knowledge.search('ما هو التعلم العميق').length > 0);

  const second = await seedBuiltinKnowledge(engine);
  assert.equal(second[0].status, 'already_indexed');
  assert.equal(saves, 1);

  const duplicateUrlKnowledge = new SaqrKnowledgeEngine();
  duplicateUrlKnowledge.addSource({
    id: source.url,
    title: 'تعلم عميق - ويكيبيديا',
    url: source.url,
    sourceType: 'web',
    text: 'نسخة مفهرسة سابقاً من الصفحة نفسها عن التعلم العميق والشبكات العصبية.'
  });
  let duplicateUrlSaves = 0;
  const duplicateUrlEngine = {
    knowledge: duplicateUrlKnowledge,
    async save() {
      duplicateUrlSaves++;
      return { sources: duplicateUrlKnowledge.sourceCount, chunks: duplicateUrlKnowledge.chunkCount, persistent: true, indexed: true };
    }
  };
  const duplicateUrlSeed = await seedBuiltinKnowledge(duplicateUrlEngine);
  assert.equal(duplicateUrlSeed[0].status, 'indexed');
  assert.equal(duplicateUrlKnowledge.sourceCount, 2);
  assert.equal(duplicateUrlSaves, 1);
  assert.ok(duplicateUrlKnowledge.search('التعلم العميق').length > 0);

  const failingKnowledge = new SaqrKnowledgeEngine();
  const failingEngine = {
    knowledge: failingKnowledge,
    async save() {
      return { sources: 0, chunks: 0, persistent: true, indexed: false };
    }
  };
  await assert.rejects(
    () => seedBuiltinKnowledge(failingEngine),
    /Built-in knowledge persistence verification failed/
  );
  console.log('Built-in knowledge source tests passed');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
