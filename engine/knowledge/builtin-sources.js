'use strict';

// Curated public sources shipped with SAQR. Each user's copy is indexed in their
// own authenticated knowledge snapshot; no shared account data is written.
const BUILTIN_KNOWLEDGE_SOURCES = Object.freeze([
  Object.freeze({
    id: 'saqr-builtin-deep-learning-ar',
    title: 'التعلّم العميق — ويكيبيديا',
    url: 'https://ar.wikipedia.org/wiki/تعلم_عميق',
    sourceType: 'builtin-web'
  })
]);

function canonicalUrl(value) {
  try {
    const url = new URL(value);
    url.hash = '';
    return url.toString().replace(/\/+$/, '');
  } catch {
    return String(value || '').replace(/\/+$/, '');
  }
}

async function seedBuiltinKnowledge(engine) {
  if (!engine || !engine.knowledge || typeof engine.crawl !== 'function') {
    throw new TypeError('A loaded SAQR engine is required');
  }
  const results = [];
  for (const source of BUILTIN_KNOWLEDGE_SOURCES) {
    const target = canonicalUrl(source.url);
    const existing = [...engine.knowledge.sources.values()].find(item => {
      const title = String(item.title || '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
      return canonicalUrl(item.url) === target ||
        (item.id === source.id && item.sourceType === source.sourceType) ||
        (/تعلم/.test(title) && /عميق/.test(title));
    });
    if (existing) {
      results.push({ id: source.id, status: 'already_indexed', title: existing.title, url: existing.url });
      continue;
    }
    const result = await engine.crawl(source.url, {
      maxPages: 1,
      maxDepth: 0,
      perHostDelayMs: 0
    });
    if (!result || Number(result.indexed) < 1) {
      const diagnostics = result && result.diagnostics ? result.diagnostics : {};
      throw new Error('Built-in knowledge source was not indexed: ' +
        JSON.stringify({ id: source.id, url: result && result.startUrl || source.url, diagnostics }));
    }
    results.push({
      id: source.id,
      status: 'indexed',
      title: source.title,
      url: result.startUrl,
      indexed: result.indexed,
      diagnostics: result.diagnostics
    });
  }
  return results;
}

module.exports = { BUILTIN_KNOWLEDGE_SOURCES, seedBuiltinKnowledge };
