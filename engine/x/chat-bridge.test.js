'use strict';

const assert = require('node:assert/strict');
const { detectCapability, executeChatCapability, buildEngineXContext, extractNumbers } = require('./chat-bridge');

assert.deepEqual(extractNumbers('اجمع ١٢ و ٢٥٫٥'), [12, 25.5]);
assert.deepEqual(extractNumbers('اجمع ١٠٬٠٠٠ و 2,500'), [10000, 2500]);
assert.deepEqual(detectCapability('اجمع الأرقام 125 و275'), { id: 'data.sum', input: { numbers: [125, 275] } });
assert.deepEqual(detectCapability('احسب المتوسط للأرقام 10 و20 و30'), { id: 'data.average', input: { numbers: [10, 20, 30] } });
assert.deepEqual(detectCapability('أوجد أكبر وأصغر قيمة: 4 و9 و2'), { id: 'data.min-max', input: { numbers: [4, 9, 2] } });
assert.equal(detectCapability('طبّع النص: إختبار محرك صقر').id, 'text.normalize-arabic');
assert.equal(detectCapability('احسب عدد الكلمات: صقر محرك ذكي').input.text, 'صقر محرك ذكي');
assert.equal(detectCapability('استخرج الكلمات المفتاحية: الذكاء الاصطناعي ومحرك البحث').id, 'text.extract-keywords');
assert.deepEqual(detectCapability('قارن التشابه بين النصين: صقر ذكي || محرك صقر'), { id: 'text.similarity-jaccard', input: { left: 'صقر ذكي', right: 'محرك صقر' } });
assert.equal(detectCapability('اشرح لي الذكاء الاصطناعي'), null);
assert.equal(detectCapability('اجمع الأرقام'), null);

(async () => {
  const { createSaqrEngineXService } = require('./service');
  const realService = createSaqrEngineXService();
  const realSum = await executeChatCapability('اجمع 125 و275', realService);
  assert.equal(realSum.ok, true);
  assert.deepEqual(realSum.output, { value: 400 });
  const realAverage = await executeChatCapability('احسب المتوسط للأرقام 10 و20 و30', realService);
  assert.equal(realAverage.ok, true);
  assert.deepEqual(realAverage.output, { value: 20, count: 3 });
  const realNormalize = await executeChatCapability('طبّع النص: إختبار محرك صقر', realService);
  assert.equal(realNormalize.ok, true);
  assert.equal(typeof realNormalize.output.text, 'string');
  const realKeywords = await executeChatCapability('استخرج الكلمات المفتاحية: الذكاء الاصطناعي ومحرك البحث', realService);
  assert.equal(realKeywords.ok, true);
  const realSimilarity = await executeChatCapability('قارن التشابه بين النصين: صقر ذكي || محرك صقر', realService);
  assert.equal(realSimilarity.ok, true);
  assert.equal(typeof realSimilarity.output.score, 'number');

  const calls = [];
  const service = {
    async execute(request) {
      calls.push(request);
      return { status: 200, body: { ok: true, output: { value: 400 } } };
    }
  };
  const result = await executeChatCapability('اجمع 125 و275', service);
  assert.equal(result.ok, true);
  assert.equal(result.capability, 'data.sum');
  assert.deepEqual(result.output, { value: 400 });
  assert.equal(calls.length, 1);
  assert.match(buildEngineXContext(result), /400/);

  const failed = await executeChatCapability('اجمع 125 و275', {
    async execute() { return { status: 400, body: { ok: false, error: 'invalid input' } }; }
  });
  assert.equal(failed.ok, false);
  assert.match(buildEngineXContext(failed), /لا تخترع نتيجة/);

  const unavailable = await executeChatCapability('اشرح لي الذكاء الاصطناعي', service);
  assert.equal(unavailable, null);
  console.log('SAQR ENGINE X chat bridge tests passed');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
