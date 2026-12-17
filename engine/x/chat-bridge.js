'use strict';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
function normalizeDigits(value) {
  return String(value).replace(/[٠-٩]/g, digit => String(ARABIC_DIGITS.indexOf(digit))).replace(/٫/g, '.');
}

function extractNumbers(text) {
  const normalized = normalizeDigits(text).replace(/(\d)[,٬](?=\d{3}(?:\D|$))/g, '$1');
  // Do not reject a number merely because it is preceded by the Arabic conjunction و.
  const matches = normalized.match(/-?\d+(?:\.\d+)?/g) || [];
  return matches.map(Number).filter(Number.isFinite);
}

function cleanTextCommand(text) {
  return String(text)
    .replace(/^\s*(?:يا صقر[،,:؛\s]*)?/u, '')
    .replace(/^\s*(?:طبّع|طبع|وحّد|وحد|حلّل|حلل|جزّئ|جزئ|قسّم|قسم|عدد الكلمات|احسب عدد الكلمات?|استخرج الكلمات المفتاحية|استخرج الكلمات الدالة|استخرج)\s*[:：-]?\s*/u, '')
    .replace(/^\s*(?:normalize|tokenize|word count|extract keywords)\s*/i, '')
    .replace(/^\s*(?:النص|الكلمات)\s*[:：-]?\s*/u, '')
    .trim();
}

function detectCapability(message) {
  if (typeof message !== 'string' || !message.trim()) return null;
  const text = normalizeDigits(message).trim();
  const numbers = extractNumbers(text);
  const hasListCue = /(?:اجمع|احسب\s+(?:مجموع|جمع)|مجموع\s+الأرقام|sum\s+these|add\s+these|average\s+of|المتوسط\s+(?:الحسابي)?|احسب\s+المتوسط|أكبر\s+وأصغر|اصغر\s+واكبر|أصغر\s+وأكبر|min(?:imum)?\s+and\s+max(?:imum)?)/iu.test(text);

  if (hasListCue && numbers.length) {
    if (/(?:المتوسط|average)/iu.test(text)) return { id: 'data.average', input: { numbers } };
    if (/(?:أكبر\s+وأصغر|اصغر\s+واكبر|أصغر\s+وأكبر|min(?:imum)?\s+and\s+max(?:imum)?)/iu.test(text)) return { id: 'data.min-max', input: { numbers } };
    return { id: 'data.sum', input: { numbers } };
  }

  if (/(?:استخرج\s+الكلمات\s+(?:المفتاحية|الدالة)|extract\s+keywords)/iu.test(text)) {
    const value = cleanTextCommand(text);
    if (value) return { id: 'text.extract-keywords', input: { text: value } };
  }

  if (/(?:قارن\s+التشابه|احسب\s+التشابه|similarity)/iu.test(text)) {
    const match = text.match(/(?:قارن\s+التشابه\s+بين\s+النصين|احسب\s+التشابه\s+بين\s+النصين|similarity\s+between)\s*[:：-]?\s*(.+?)\s*\|\|\s*(.+)$/iu);
    if (match && match[1].trim() && match[2].trim()) {
      return { id: 'text.similarity-jaccard', input: { left: match[1].trim(), right: match[2].trim() } };
    }
  }

  if (/(?:طبّع|طبع|وحّد\s+الحروف|وحد\s+الحروف|normalize\s+arabic)/iu.test(text)) {
    const value = cleanTextCommand(text);
    if (value) return { id: 'text.normalize-arabic', input: { text: value } };
  }

  if (/(?:جزّئ\s+النص|جزئ\s+النص|قسّم\s+النص|قسم\s+النص|tokenize)/iu.test(text)) {
    const value = cleanTextCommand(text);
    if (value) return { id: 'text.tokenize', input: { text: value } };
  }

  if (/(?:احسب\s+عدد\s+الكلمات|عدد\s+الكلمات|word\s+count)/iu.test(text)) {
    const value = cleanTextCommand(text);
    if (value) return { id: 'text.word-count', input: { text: value } };
  }

  return null;
}

async function executeChatCapability(message, service) {
  const request = detectCapability(message);
  if (!request) return null;
  try {
    const result = await service.execute(request);
    if (result.status !== 200 || !result.body || result.body.ok !== true) {
      return {
        attempted: true,
        ok: false,
        capability: request.id,
        error: result.body && result.body.error ? result.body.error : 'تعذر تنفيذ القدرة.'
      };
    }
    return {
      attempted: true,
      ok: true,
      capability: request.id,
      input: request.input,
      output: result.body.output,
      execution: result.body
    };
  } catch (error) {
    return { attempted: true, ok: false, capability: request.id, error: 'تعذر تنفيذ القدرة بأمان.' };
  }
}

function buildEngineXContext(result) {
  if (!result) return '';
  if (!result.ok) {
    return '\n\nنتيجة تنفيذ SAQR ENGINE X: حاول النظام تنفيذ القدرة ' + result.capability +
      ' لكن التنفيذ لم ينجح. لا تخترع نتيجة ولا تقل إن العملية اكتملت. وضّح للمستخدم أن التنفيذ تعذّر.';
  }
  return '\n\nنتيجة موثقة من SAQR ENGINE X (تنفيذ فعلي على الخادم):\n' +
    JSON.stringify({ capability: result.capability, input: result.input, output: result.output }) +
    '\nاعتمد على output كما هو عند الإجابة. لا تغيّر الأرقام ولا تدّعِ تشغيل أي أداة أخرى. اذكر باختصار أن العملية نُفذت بواسطة محرك صقر عندما يكون ذلك مفيداً.';
}

module.exports = { detectCapability, executeChatCapability, buildEngineXContext, extractNumbers };
