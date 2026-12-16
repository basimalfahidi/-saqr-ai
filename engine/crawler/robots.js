'use strict';

const MAX_ROBOTS_BYTES = 512 * 1024;
const MAX_LINES = 10000;

function parseRobots(input, userAgent = 'SAQRBot') {
  if (typeof input !== 'string' || Buffer.byteLength(input, 'utf8') > MAX_ROBOTS_BYTES) {
    throw new TypeError('robots.txt must be a bounded UTF-8 string');
  }
  const lines = input.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines.length > MAX_LINES) throw new TypeError('robots.txt has too many lines');

  const groups = [];
  let group = null;
  let sawRule = false;
  const sitemaps = [];
  for (const raw of lines) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    if (colon < 1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === 'user-agent') {
      if (!group || sawRule) {
        group = { agents: [], rules: [], crawlDelay: null };
        groups.push(group);
        sawRule = false;
      }
      group.agents.push(value.toLowerCase());
    } else if (key === 'sitemap') {
      if (value) sitemaps.push(value);
    } else if (group && (key === 'allow' || key === 'disallow')) {
      if (value) group.rules.push({ type: key, path: value });
      sawRule = true;
    } else if (group && key === 'crawl-delay') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0 && n <= 86400) group.crawlDelay = n;
      sawRule = true;
    }
  }

  const ua = String(userAgent).toLowerCase();
  let best = -1;
  let selected = [];
  for (const g of groups) {
    const matches = g.agents.filter(a => a === '*' || (a && ua.includes(a)));
    if (!matches.length) continue;
    const score = Math.max(...matches.map(a => a === '*' ? 0 : a.length));
    if (score > best) { best = score; selected = [g]; }
    else if (score === best) selected.push(g);
  }
  if (best < 0) return { rules: [], crawlDelay: null, sitemaps };

  return {
    rules: selected.flatMap(g => g.rules),
    crawlDelay: selected.map(g => g.crawlDelay).filter(v => v !== null).reduce((a,b)=>Math.max(a,b), 0) || null,
    sitemaps
  };
}

function isAllowed(pathname, policy) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || !policy || !Array.isArray(policy.rules)) return false;
  let winner = null;
  for (const rule of policy.rules) {
    const pattern = rule.path;
    const end = pattern.endsWith('$');
    const raw = end ? pattern.slice(0, -1) : pattern;
    const escaped = raw.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    let re;
    try { re = new RegExp('^' + escaped + (end ? '$' : '')); } catch { continue; }
    if (!re.test(pathname)) continue;
    const specificity = raw.replace(/\*/g, '').length;
    if (!winner || specificity > winner.specificity ||
        (specificity === winner.specificity && rule.type === 'allow' && winner.type === 'disallow')) {
      winner = { type: rule.type, specificity };
    }
  }
  return !winner || winner.type === 'allow';
}

function evaluateRobotsResponse(status, body, userAgent = 'SAQRBot') {
  // Fail closed on fetch/network/HTTP errors. A successful 2xx response is parsed.
  if (!Number.isInteger(status) || status < 200 || status >= 300) {
    return { ok: false, reason: 'robots-unavailable', policy: { rules: [{ type: 'disallow', path: '/' }], crawlDelay: null, sitemaps: [] } };
  }
  try { return { ok: true, policy: parseRobots(body, userAgent) }; }
  catch { return { ok: false, reason: 'robots-invalid', policy: { rules: [{ type: 'disallow', path: '/' }], crawlDelay: null, sitemaps: [] } }; }
}

module.exports = { parseRobots, isAllowed, evaluateRobotsResponse };
