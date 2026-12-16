'use strict';

const MAX_RESPONSE_CHARS = 1_000_000;

function normalizeResult(item) {
  if (!item || typeof item !== 'object') return null;
  const title = typeof item.title === 'string' ? item.title.trim().slice(0, 200) : '';
  const snippet = typeof item.content === 'string' ? item.content.trim().slice(0, 500) : '';
  let url;
  try {
    url = new URL(item.url);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
  } catch { return null; }
  if (!title) return null;
  return { title, url: url.href, snippet };
}

function parseSearxngJson(payload, limit = 6) {
  const source = payload && Array.isArray(payload.results) ? payload.results : [];
  const results = [];
  const seen = new Set();
  for (const item of source) {
    const result = normalizeResult(item);
    if (!result || seen.has(result.url)) continue;
    seen.add(result.url);
    results.push(result);
    if (results.length >= Math.max(1, Math.min(10, limit))) break;
  }
  return results;
}

function getSearxngEndpoint(baseUrl) {
  const raw = String(baseUrl || process.env.SEARXNG_URL || '').trim();
  if (!raw) throw new Error('SEARXNG_URL is not configured');
  let base;
  try { base = new URL(raw); } catch { throw new Error('SEARXNG_URL is invalid'); }
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
    throw new Error('SEARXNG_URL must be an HTTP(S) base URL without credentials, query, or fragment');
  }
  base.pathname = base.pathname.replace(/\/$/, '') + '/search';
  base.search = '';
  return base;
}

async function searchSearxng(query, options = {}) {
  const q = String(query || '').trim();
  if (!q || q.length > 1200) throw new Error('Search query is empty or too long');
  const endpoint = getSearxngEndpoint(options.baseUrl);
  const form = new URLSearchParams({
    q,
    format: 'json',
    language: 'ar',
    safesearch: '1'
  });
  const response = await (options.fetch || fetch)(endpoint, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded',
      'user-agent': 'SAQR-AI/1.0 (self-hosted search)'
    },
    body: form.toString(),
    signal: AbortSignal.timeout(options.timeout || 12000),
    redirect: 'error'
  });
  if (!response.ok) throw new Error('SearXNG search returned ' + response.status);
  const body = await response.text();
  if (body.length > MAX_RESPONSE_CHARS) throw new Error('SearXNG response exceeded the size limit');
  let payload;
  try { payload = JSON.parse(body); } catch { throw new Error('SearXNG returned invalid JSON'); }
  const results = parseSearxngJson(payload, options.limit || 6);
  if (!results.length) throw new Error('SearXNG returned no usable results');
  return results;
}

// Kept as a compatibility alias for the existing fallback route.
const searchDuckDuckGo = searchSearxng;

module.exports = { getSearxngEndpoint, parseSearxngJson, searchSearxng, searchDuckDuckGo };
