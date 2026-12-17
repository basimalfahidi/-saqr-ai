'use strict';

function normalizeToken(value) {
  let token = String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
  if (token.length > 4 && token.startsWith('و')) token = token.slice(1);
  if (token.length > 3 && token.startsWith('ال')) token = token.slice(2);
  return token;
}

const STOP_WORDS = new Set([
  'ابحث','بحث','لي','لنا','عندي','معرفتي','المحفوظة','المحفوظ','المحفوظات',
  'استخرج','استخراج','اقتباس','اقتباسا','اقتباسات','حرفي','حرفيا','حرفية','صفحة','صفحه','معرفة',
  'استخدم','تستخدم','استخدام','معلوماتك','العامة','عامة','اذا','إذا','واذا','لم','تجد','نص','محفوظا','فقل','بوضوح','لا','اسم','اعرض','صقر','رابطه','نصا',
  'عن','في','من','الى','على','مع','ما','ماذا','وش','كيف','هل','هو','هي','هذا','هذه',
  'ذلك','تلك','الذي','التي','ثم','و','او','اذكر','اشرح','شرح','وضح','وضحلي',
  'اهم','معلومات','معلومة','المعلومات','المصادر','مصادر','مصدر','روابط','رابط',
  'اعطني','عطني','اعرض','اعرضلي','فضلا','رجاء','لو','سمحت','بخصوص','حول','بشأن',
  'روابطها','ذكر','واشرح','ويذكر','الفرق','بين','العلاقة','علاقة'
].map(normalizeToken));

function meaningfulTerms(value) {
  const tokens = String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
    .match(/[\p{L}\p{N}]{2,}/gu) || [];
  return [...new Set(tokens.map(normalizeToken).filter(token => token.length > 1 && !STOP_WORDS.has(token)))];
}

function sourceRelevance(query, source) {
  const queryTerms = meaningfulTerms(query);
  if (!queryTerms.length || !source) return { relevant: false, matched: 0, coverage: 0 };
  let urlText = '';
  try { urlText = new URL(String(source.url || '')).pathname.replace(/[-_/]+/g, ' '); } catch {}
  const titleTerms = new Set(meaningfulTerms(source.title || ''));
  const evidenceTerms = new Set(meaningfulTerms(String(source.snippet || '') + ' ' + urlText));
  const titleMatches = queryTerms.filter(term => titleTerms.has(term)).length;
  const evidenceMatches = queryTerms.filter(term => evidenceTerms.has(term)).length;
  const matched = new Set([
    ...queryTerms.filter(term => titleTerms.has(term)),
    ...queryTerms.filter(term => evidenceTerms.has(term))
  ]).size;
  const coverage = matched / queryTerms.length;
  const minimumMatches = queryTerms.length >= 3 ? 2 : 1;
  const relevant = matched >= minimumMatches &&
    coverage >= (queryTerms.length >= 3 ? 0.3 : 0.5) &&
    (titleMatches > 0 || evidenceMatches >= minimumMatches);
  return { relevant, matched, coverage, titleMatches, evidenceMatches };
}

function filterRelevantSources(query, sources, options = {}) {
  const limit = Math.max(1, Math.min(20, Number(options.limit) || 8));
  return (Array.isArray(sources) ? sources : [])
    .filter(source => source && sourceRelevance(query, source).relevant)
    .slice(0, limit);
}

module.exports = { meaningfulTerms, sourceRelevance, filterRelevantSources };
