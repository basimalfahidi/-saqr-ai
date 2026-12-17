'use strict';

const assert = require('node:assert/strict');
const {
  normalizeEvidenceWhitespace,
  buildEvidencePack,
  findExactQuote,
  verifyQuotedClaims,
  redactUnverifiedQuotes,
  buildGroundedKnowledgeInstructions
} = require('./knowledge-evidence');

function run() {
  assert.equal(normalizeEvidenceWhitespace('  نص\\n  عربي  '), 'نص عربي');

  const pack = buildEvidencePack([
    { source_id: 'a', title: 'مصدر أول', url: 'https://example.org/a', snippet: 'التعلم العميق فرع من تعلم الآلة. يعتمد على الشبكات العصبية.' },
    { source_id: 'a', title: 'مكرر', snippet: 'مكرر لا يجب إضافته' },
    { source_id: 'b', title: 'مصدر ثان', snippet: 'تستخدم النماذج في معالجة الصور والكلام.' },
    { source_id: '', title: 'غير صالح', snippet: 'نص' },
    null
  ]);
  assert.equal(pack.length, 2);
  assert.equal(pack[0].evidence_id, 'a');
  assert.equal(pack[0].text, 'التعلم العميق فرع من تعلم الآلة. يعتمد على الشبكات العصبية.');

  const quote = 'التعلم العميق فرع من تعلم الآلة.';
  const proof = findExactQuote(quote, pack);
  assert.equal(proof.verified, true);
  assert.equal(proof.evidence_id, 'a');
  assert.equal(findExactQuote('اقتباس غير موجود في النص المحفوظ', pack), null);
  assert.equal(findExactQuote('قصير', pack), null);

  const answer = 'قال المصدر «' + quote + '» ثم أضاف “معلومة مختلقة بالكامل”.';
  const verified = verifyQuotedClaims(answer, pack);
  assert.equal(verified.checked, 2);
  assert.equal(verified.verified, 1);
  assert.equal(verified.unverified.length, 1);

  const safe = redactUnverifiedQuotes(answer, pack);
  assert.ok(safe.text.includes(quote));
  assert.ok(safe.text.includes('[اقتباس غير متحقق من النص المحفوظ]'));
  assert.equal(safe.verified, 1);

  const prompt = buildGroundedKnowledgeInstructions(pack);
  assert.ok(prompt.includes('ليس بالضرورة النص الكامل'));
  assert.ok(prompt.includes('معرّف الدليل: a'));
  assert.ok(prompt.includes(quote));

  const empty = buildEvidencePack([]);
  assert.deepEqual(empty, []);
  assert.equal(buildGroundedKnowledgeInstructions(empty), '');
  console.log('SAQR grounded knowledge evidence tests passed');
}

run();
