'use strict';

const RAW_STOP_WORDS = [
  'في','من','على','الى','إلى','عن','مع','هذا','هذه','ذلك','تلك','هو','هي','هم','هن',
  'كان','كانت','يكون','تكون','ما','ماذا','متى','أين','كيف','هل','ثم','او','أو','و','ف','ب','ل',
  'the','a','an','and','or','of','to','in','on','for','is','are'
];

function normalizeArabic(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/گ/g, 'ك')
    .replace(/چ/g, 'ج')
    .replace(/پ/g, 'ب')
    .replace(/ڤ/g, 'ف');
}

const STOP_WORDS = new Set(RAW_STOP_WORDS.map(word => normalizeArabic(word)));

function tokenize(value, options = {}) {
  const customStopWords = options.stopWords;
  const stopWords = customStopWords
    ? new Set([...customStopWords].map(word => normalizeArabic(word)))
    : STOP_WORDS;
  const tokens = normalizeArabic(value).match(/[\p{L}\p{N}]+/gu) || [];
  return tokens.filter(token =>
    token.length > 1 &&
    !stopWords.has(token)
  );
}

module.exports = { normalizeArabic, tokenize, STOP_WORDS };
