'use strict';

const assert = require('node:assert/strict');
const { SaqrKnowledgeEngine, splitIntoChunks } = require('./pipeline');

function run() {
  assert.deepEqual(splitIntoChunks(''), []);
  const longText = ('المعرفة العربية ومحركات البحث تسترجع المعلومات بدقة.\n').repeat(90);
  const chunks = splitIntoChunks(longText, { chunkChars: 500, overlapChars: 60 });
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every(chunk => chunk.text.length <= 500));

  const knowledge = new SaqrKnowledgeEngine();
  const first = knowledge.addSource({
    id: 'arabic-search-guide',
    title: 'دليل البحث العربي',
    url: 'https://example.org/arabic-search',
    sourceType: 'web',
    text: 'محرك البحث العربي يستخدم فهرسة الكلمات وترتيب BM25 لاسترجاع المستندات ذات الصلة.\n\nتساعد معالجة اللغة العربية على تطبيع الهمزات والتشكيل وتحسين جودة النتائج.'
  });
  assert.equal(first.chunks, 1);
  assert.equal(knowledge.sourceCount, 1);
  const searchHit = knowledge.search('كيف يفهرس محرك البحث المستندات')[0];
  assert.equal(searchHit.source_id, 'arabic-search-guide');
  assert.equal(searchHit.evidence_id, 'arabic-search-guide:' + searchHit.chunk_id);
  assert.equal(searchHit.evidence_text, searchHit.snippet);
  assert.equal(searchHit.snippet_start, 0);
  assert.equal(searchHit.snippet_end, searchHit.snippet.length);

  const grounded = knowledge.buildContext('معالجة اللغة العربية وتطبيع الهمزات');
  assert.ok(grounded.context.includes('دليل البحث العربي'));
  assert.equal(grounded.sources[0].url, 'https://example.org/arabic-search');

  knowledge.addSource({
    id: 'arabic-search-guide',
    title: 'نسخة محدثة',
    url: 'https://example.org/arabic-search',
    text: 'قاعدة المعرفة المحدثة تتضمن معلومات عن الفهرسة الدلالية والبحث الهجين.'
  });
  assert.equal(knowledge.sourceCount, 1);
  assert.equal(knowledge.search('الفهرسة الدلالية')[0].title, 'نسخة محدثة');
  assert.equal(knowledge.removeSource('arabic-search-guide'), true);
  assert.equal(knowledge.chunkCount, 0);
  assert.equal(knowledge.removeSource('missing'), false);

  const exported = new SaqrKnowledgeEngine();
  exported.addSource({ id: 'one', title: 'معلومة', url: 'https://example.org/one', text: 'المعرفة المنظمة تساعد على الإجابة عن الأسئلة.' });
  const restored = new SaqrKnowledgeEngine();
  assert.equal(restored.import(exported.export()), 1);
  assert.equal(restored.sourceCount, 1);
  assert.ok(restored.search('المعرفة المنظمة').length > 0);
  assert.throws(() => restored.addSource({ id: 'bad', text: '   ' }), /readable text/);
  console.log('SAQR knowledge retrieval tests passed');
}

run();
