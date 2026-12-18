'use strict';

const assert = require('node:assert/strict');
const { SaqrSearchIndex } = require('./index');
const { normalizeArabic, tokenize } = require('./tokenize');

function run() {
  assert.equal(normalizeArabic('إِنَّ الْعَرَبِيَّةَ'), 'ان العربيه');
  assert.deepEqual(tokenize('ما هو محرك البحث في صقر؟'), ['محرك', 'البحث', 'صقر']);

  // Test Persian/Arabic variant normalization
  assert.equal(normalizeArabic('گچپڤ'), 'كجبف');

  // A caller-supplied stop-word list replaces the defaults and is normalized too.
  assert.deepEqual(tokenize('في صقر محرك', { stopWords: ['صقر'] }), ['في', 'محرك']);
  assert.deepEqual(tokenize('إلى صقر', { stopWords: ['صقر'] }), ['الي']);

  const index = new SaqrSearchIndex();
  index.add({ id: 'a', title: 'محرك بحث صقر', text: 'محرك بحث عربي يفهرس الصفحات ويسترجع النتائج', url: 'https://saqr.example/a' });
  index.add({ id: 'b', title: 'الطقس', text: 'معلومات عن الطقس ودرجات الحرارة' });
  const results = index.search('محرك بحث عربي');
  assert.equal(results[0].id, 'a');
  assert.ok(results[0].score > 0);
  assert.equal(index.search('مصطلح غير موجود').length, 0);

  const longText = 'مقدمة عامة لا تتضمن عبارة البحث. '.repeat(30) + 'الدليل الأصلي يشرح الشبكات العصبية العميقة بوضوح.';
  index.add({ id: 'long', title: 'مرجع تقني', text: longText });
  const focused = index.search('الشبكات العصبية العميقة')[0];
  assert.ok(focused.snippet.includes('الشبكات العصبية العميقة'));
  assert.ok(focused.snippet_start > 0);
  assert.equal(longText.slice(focused.snippet_start, focused.snippet_end), focused.snippet);
  index.remove('long');

  index.add({ id: 'a', title: 'مستند محدث', text: 'محتوى جديد عن الفهرسة' });
  assert.equal(index.search('محرك بحث عربي').length, 0);
  assert.equal(index.search('الفهرسة')[0].id, 'a');
  assert.equal(index.remove('b'), true);
  assert.equal(index.remove('missing'), false);

  const restored = new SaqrSearchIndex();
  assert.equal(restored.import(index.export()), 1);
  assert.equal(restored.search('مستند محدث')[0].id, 'a');
  assert.throws(() => restored.import({ version: 99, documents: [] }), /Unsupported/);

  console.log('SAQR native search index tests passed');
}

run();
