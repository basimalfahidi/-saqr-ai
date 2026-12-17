'use strict';

const assert = require('node:assert/strict');
const {
  normalizeEvidenceWhitespace,
  buildEvidencePack,
  findExactQuote,
  verifyQuotedClaims,
  redactUnverifiedQuotes,
  buildGroundedKnowledgeInstructions,
  buildQuoteVerificationInstructions,
  formatQuoteVerificationReceipt,
  buildNoEvidenceQuoteResponse
} = require('./knowledge-evidence');

function run() {
  assert.equal(normalizeEvidenceWhitespace('  نص\n  عربي  '), 'نص عربي');

  const pack = buildEvidencePack([
    { source_id: 'a', title: 'مصدر أول', url: 'https://example.org/a', snippet: 'التعلم العميق فرع من تعلم الآلة. يعتمد على الشبكات العصبية.' },
    { source_id: 'a', title: 'مكرر', snippet: 'مكرر لا يجب إضافته' },
    { source_id: 'a', evidence_id: 'a:chunk-2', chunk_id: 'chunk-2', title: 'مصدر أول', snippet: 'تفصيل آخر محفوظ في مقطع مستقل.' },
    { source_id: 'b', title: 'مصدر ثان', snippet: 'تستخدم النماذج في معالجة الصور والكلام.' },
    { source_id: '', title: 'غير صالح', snippet: 'نص' },
    null
  ]);
  assert.equal(pack.length, 3);
  assert.equal(pack[0].evidence_id, 'a');
  assert.equal(pack[0].text, 'التعلم العميق فرع من تعلم الآلة. يعتمد على الشبكات العصبية.');
  assert.equal(pack[1].evidence_id, 'a:chunk-2');
  assert.equal(findExactQuote('تفصيل آخر محفوظ في مقطع مستقل.', pack).evidence_id, 'a:chunk-2');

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

  const longQuote = 'اقتباس موجود في نهاية المقطع الكامل';
  const longChunk = 'مقدمة غير مرتبطة. '.repeat(50) + longQuote;
  const longPack = buildEvidencePack([{
    source_id: 'long-source', evidence_id: 'long-source:chunk-9', chunk_id: 'chunk-9',
    evidence_text: longChunk, content_length: longChunk.length, content_truncated: false
  }]);
  assert.equal(longPack[0].evidence_id, 'long-source:chunk-9');
  assert.equal(longPack[0].chunk_id, 'chunk-9');
  assert.equal(longPack[0].truncated, false);
  assert.equal(findExactQuote(longQuote, longPack).verified, true);

  const truncatedPack = buildEvidencePack([{
    source_id: 'partial', evidence_text: 'مقتطف جزئي من المصدر', content_truncated: true
  }]);
  assert.equal(truncatedPack[0].truncated, true);

  const prompt = buildGroundedKnowledgeInstructions(pack);
  assert.ok(prompt.includes('ليس بالضرورة النص الكامل'));
  assert.ok(prompt.includes('معرّف الدليل: a'));
  assert.ok(prompt.includes(quote));

  const receipt = formatQuoteVerificationReceipt({ ...verified, evidence: pack });
  assert.ok(receipt.includes('معرّف الدليل: a'));
  assert.ok(receipt.includes('غير مثبت'));
  const noEvidenceInstructions = buildQuoteVerificationInstructions([]);
  assert.ok(noEvidenceInstructions.includes('لا توجد مقاطع معرفة محفوظة'));
  const emptyVerification = redactUnverifiedQuotes('«اقتباس مختلق لا يوجد في أي دليل»', []);
  assert.equal(emptyVerification.verified, 0);
  assert.ok(emptyVerification.text.includes('[اقتباس غير متحقق من النص المحفوظ]'));
  assert.ok(formatQuoteVerificationReceipt(emptyVerification).includes('0 من 1'));

  const noEvidenceReply = buildNoEvidenceQuoteResponse();
  assert.ok(noEvidenceReply.startsWith('ما أقدر أقدّم اقتباساً حرفياً'));
  assert.ok(noEvidenceReply.includes('لم يُعرض اقتباس حرفي قابل للفحص'));
  assert.ok(!noEvidenceReply.includes('[اقتباس غير متحقق'));

  const empty = buildEvidencePack([]);
  assert.deepEqual(empty, []);
  assert.equal(buildGroundedKnowledgeInstructions(empty), '');
  assert.ok(buildQuoteVerificationInstructions(pack).includes('لا تخترع أرقام مقاطع'));
  console.log('SAQR grounded knowledge evidence tests passed');
}

run();
