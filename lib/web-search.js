'use strict';

function decodeHtml(value) {
  return String(value || '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    const key = entity.toLowerCase();
    if (key === 'amp') return '&';
    if (key === 'lt') return '<';
    if (key === 'gt') return '>';
    if (key === 'quot') return '"';
    if (key === 'apos' || key === '#39') return "'";
    if (key === 'nbsp') return ' ';
    if (key.startsWith('#x')) return String.fromCodePoint(parseInt(key.slice(2), 16));
    if (key.startsWith('#')) return String.fromCodePoint(parseInt(key.slice(1), 10));
    return match;
  });
}

function cleanText(value) {
  return decodeHtml(String(value || '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ').trim().slice(0, 700);
}

function unwrapSearchUrl(value) {
  try {
    const parsed = new URL(decodeHtml(value), 'https://html.duckduckgo.com');
    if (parsed.hostname.endsWith('duckduckgo.com') && parsed.pathname === '/l/') {
      const target = parsed.searchParams.get('uddg');
      if (target) return new URL(target).toString();
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

function parseDuckDuckGoHtml(html, limit = 8) {
  const source = String(html || '');
  const anchors = [];
  const anchorPattern = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorPattern.exec(source))) {
    const tag = match[0].slice(0, match[0].indexOf('>') + 1);
    if (!/class=["'][^"']*result__a/i.test(tag)) continue;
    const href = tag.match(/href=["']([^"']+)["']/i);
    if (!href) continue;
    const url = unwrapSearchUrl(href[1]);
    if (!url || !/^https:\/\//i.test(url)) continue;
    let parsed;
    try { parsed = new URL(url); } catch { continue; }
    if (/(^|\.)duckduckgo\.com$/i.test(parsed.hostname)) continue;
    anchors.push({ title: cleanText(match[1]), url: parsed.toString() });
    if (anchors.length >= Math.max(1, Math.min(20, limit))) break;
  }
  const snippets = [];
  const snippetPattern = /<(?:a|div|span)[^>]*class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div|span)>/gi;
  while ((match = snippetPattern.exec(source))) snippets.push(cleanText(match[1]));
  const seen = new Set();
  return anchors.map((item, index) => ({
    ...item,
    snippet: snippets[index] || ''
  })).filter(item => {
    if (!item.title || seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

async function searchDuckDuckGo(query, options = {}) {
  const q = String(query || '').trim().slice(0, 500);
  if (!q) return [];
  const fetchImpl = options.fetchImpl || fetch;
  const response = await fetchImpl('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), {
    method: 'GET',
    headers: {
      'accept': 'text/html,application/xhtml+xml',
      'user-agent': 'Mozilla/5.0 (compatible; SAQR-AI/1.0; +https://saqr-ai.onrender.com)'
    },
    signal: AbortSignal.timeout(Math.max(3000, Math.min(15000, Number(options.timeoutMs) || 10000)))
  });
  if (!response.ok) throw new Error('DuckDuckGo search failed (' + response.status + ')');
  return parseDuckDuckGoHtml(await response.text(), options.limit || 8);
}

module.exports = { decodeHtml, cleanText, unwrapSearchUrl, parseDuckDuckGoHtml, searchDuckDuckGo };
