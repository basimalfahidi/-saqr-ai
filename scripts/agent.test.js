'use strict';
const assert = require('node:assert/strict');
const { createOfficeArtifact, MIME } = require('../agent/documents');

(async () => {
  for (const [name, content] of [
    ['saqr.docx', '# تقرير صقر\n\nمحتوى تجريبي'],
    ['saqr.xlsx', '[{"الاسم":"صقر","القيمة":1},{"الاسم":"اختبار","القيمة":2}]'],
    ['saqr.pptx', '# عرض صقر\n## المقدمة\n- نقطة أولى\n- نقطة ثانية']
  ]) {
    const result = await createOfficeArtifact(name, content);
    assert.equal(result.mime, MIME[name.slice(name.lastIndexOf('.'))]);
    assert.ok(Buffer.isBuffer(result.buffer), name + ' must return a Buffer');
    assert.ok(result.buffer.length > 500, name + ' must not be empty');
    assert.equal(result.buffer[0], 0x50, name + ' must be a valid OOXML ZIP container');
    assert.equal(result.buffer[1], 0x4b, name + ' must be a valid OOXML ZIP container');
  }
  await assert.rejects(() => createOfficeArtifact('unsafe.exe', 'x'));
  console.log('SAQR Office artifact tests passed: DOCX, XLSX, PPTX generation and unsupported-extension rejection.');
})().catch(error => { console.error(error.stack || error.message); process.exitCode = 1; });
