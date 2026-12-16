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
    .replace(/ة/g, 'ه');
}

// Normalize stop words with the same rules used for indexed/query text.
const STOP_WORDS = new Set(RAW_STOP_WORDS.map(normalizeArabic));

function tokenize(value, options = {}) {
  const stopWords = options.stopWords || STOP_WORDS;
  return normalizeArabic(value)
    .match(/[\p{L}\p{N}]+/gu) || []
    .filter(token => token.length > 1 && !stopWords.has(token));
}

module.exports = { normalizeArabic, tokenize, STOP_WORDS };
