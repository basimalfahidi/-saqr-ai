'use strict';

const { normalizeArabic, tokenize } = require('../search/tokenize');

function requireText(input) {
  if (!input || typeof input.text !== 'string') throw new TypeError('text must be a string');
  if (input.text.length > 20000) throw new RangeError('text is too long');
  return input.text;
}

function requireNumbers(input) {
  if (!input || !Array.isArray(input.numbers) || !input.numbers.length ||
      input.numbers.length > 1000 ||
      input.numbers.some(value => typeof value !== 'number' || !Number.isFinite(value))) {
    throw new TypeError('numbers must be a non-empty array of finite numbers');
  }
  return input.numbers;
}

function addBuiltins(registry) {
  const textSchema = { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 20000 } } };
  const numberSchema = { type: 'object', required: ['numbers'], properties: { numbers: { type: 'array', minItems: 1, maxItems: 1000, items: { type: 'number' } } } };
  const common = { safety: ['pure-function', 'no-network', 'no-filesystem', 'no-model-call'], dependencies: ['node-runtime'], version: '1.0.0' };

  registry.register({
    ...common, id: 'text.normalize-arabic', domain: 'language',
    description: 'توحيد الحروف العربية وإزالة التشكيل والتطويل.',
    inputSchema: textSchema, outputSchema: { type: 'object', required: ['text'] }
  }, input => ({ text: normalizeArabic(requireText(input)) }));

  registry.register({
    ...common, id: 'text.tokenize', domain: 'language',
    description: 'تجزئة النص العربي والإنجليزي إلى كلمات قابلة للفهرسة.',
    inputSchema: textSchema, outputSchema: { type: 'object', required: ['tokens'] }
  }, input => ({ tokens: tokenize(requireText(input)) }));

  registry.register({
    ...common, id: 'text.word-count', domain: 'language',
    description: 'حساب عدد الكلمات بعد التطبيع.',
    inputSchema: textSchema, outputSchema: { type: 'object', required: ['count'] }
  }, input => ({ count: tokenize(requireText(input), { stopWords: [] }).length }));

  registry.register({
    ...common, id: 'text.extract-keywords', domain: 'language',
    description: 'استخراج أكثر الكلمات تكرارًا بعد استبعاد الكلمات الشائعة.',
    inputSchema: { ...textSchema, properties: { ...textSchema.properties, limit: { type: 'integer', minimum: 1, maximum: 20 } } },
    outputSchema: { type: 'object', required: ['keywords'] }
  }, input => {
    const limit = Math.max(1, Math.min(20, Number(input.limit) || 10));
    const counts = new Map();
    for (const token of tokenize(requireText(input))) counts.set(token, (counts.get(token) || 0) + 1);
    return { keywords: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([word, count]) => ({ word, count })) };
  });

  registry.register({
    ...common, id: 'text.similarity-jaccard', domain: 'language',
    description: 'قياس التشابه اللفظي بين نصين باستخدام معامل جاكارد.',
    inputSchema: { type: 'object', required: ['left', 'right'], properties: { left: { type: 'string', maxLength: 20000 }, right: { type: 'string', maxLength: 20000 } } },
    outputSchema: { type: 'object', required: ['score', 'sharedTerms'] }
  }, input => {
    if (!input || typeof input.left !== 'string' || typeof input.right !== 'string' || input.left.length > 20000 || input.right.length > 20000) {
      throw new TypeError('left and right must be strings');
    }
    const left = new Set(tokenize(input.left));
    const right = new Set(tokenize(input.right));
    const shared = [...left].filter(term => right.has(term)).sort();
    const unionSize = new Set([...left, ...right]).size;
    return { score: unionSize ? Number((shared.length / unionSize).toFixed(6)) : 1, sharedTerms: shared };
  });

  registry.register({
    ...common, id: 'data.sum', domain: 'data',
    description: 'جمع قائمة أرقام محدودة مع التحقق من القيم.',
    inputSchema: numberSchema, outputSchema: { type: 'object', required: ['value'] }
  }, input => ({ value: requireNumbers(input).reduce((sum, value) => sum + value, 0) }));

  registry.register({
    ...common, id: 'data.average', domain: 'data',
    description: 'حساب المتوسط الحسابي لقائمة أرقام.',
    inputSchema: numberSchema, outputSchema: { type: 'object', required: ['value', 'count'] }
  }, input => {
    const numbers = requireNumbers(input);
    return { value: numbers.reduce((sum, value) => sum + value, 0) / numbers.length, count: numbers.length };
  });

  registry.register({
    ...common, id: 'data.min-max', domain: 'data',
    description: 'استخراج أصغر وأكبر قيمة من قائمة أرقام.',
    inputSchema: numberSchema, outputSchema: { type: 'object', required: ['min', 'max', 'count'] }
  }, input => {
    const numbers = requireNumbers(input);
    return { min: Math.min(...numbers), max: Math.max(...numbers), count: numbers.length };
  });

  return registry;
}

module.exports = { addBuiltins };
