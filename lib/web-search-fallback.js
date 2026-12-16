'use strict';

function decodeHtml(value) {
  return String(value || '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/<[^>]*>/g, '').replace(/\\s+/g, ' ').trim();
}

function unwrapResultUrl(raw) {
  try {
    const url = new URL(raw, 'https://html.duckduckgo.com');
    const redirected = url.searchParams.get('uddg');
    const target = new URL(redirected || url.href);
    if (target.protocol !== 'https:' || /(^|\\.)duckduckgo\\.com$/i.test(target.hostname)) return null;
    return target.href;
  } catch { return null; }
}

function parseDuckDuckGoHtml(html, limit = 6) {
  const source = String(html || '');
  const anchors = [...source.matchAll(/<a\\b[^>]*class=["'][^"']*result__a[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\\s\\S]*?)<\\/a>/gi)];
  const results = [];
  const seen = new Set();
  for (let i = 0; i < anchors.length && results.length < limit; i++) {
    const match = anchors[i];
    const url = unwrapResultUrl(match[1]);
    const title = decodeHtml(match[2]);
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    const end = anchors[i + 1] ? anchors[i + 1].index : source.length;
    const section = source.slice(match.index, end);
    const snippetMatch = section.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\\s\\S]*?)<\\/[^>]+>/i);
    results.push({ title: title.slice(0, 200), url, snippet: decodeHtml(snippetMatch && snippetMatch[1]).slice(0, 500) });
  }
  return results;
}

async function searchDuckDuckGo(query, options = {}) {
  const url = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query);
  const response = await (options.fetch || fetch)(url, {
    headers: { 'user-agent': 'SAQR-AI/1.0 (web search fallback)', accept: 'text/html' },
    signal: AbortSignal.timeout(options.timeout || 10000)
  });
  if (!response.ok) throw new Error('DuckDuckGo search returned ' + response.status);
  const html = await response.text();
  const results = parseDuckDuckGoHtml(html, options.limit || 6);
  if (!results.length) throw new Error('DuckDuckGo returned no parseable results');
  return results;
}

module.exports = { parseDuckDuckGoHtml, searchDuckDuckGo };
