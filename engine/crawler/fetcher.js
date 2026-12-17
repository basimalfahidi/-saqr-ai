'use strict';

const dns = require('node:dns/promises');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const { validateUrlShape, isPublicIpv4 } = require('./url-policy');
const { evaluateRobotsResponse, isAllowed } = require('./robots');

const DEFAULTS = Object.freeze({ userAgent: 'SAQRBot/0.1 (+https://github.com/basimalfahidi/-saqr-ai)', timeoutMs: 10000, maxBytes: 5 * 1024 * 1024, maxRedirects: 3, maxPages: 20, maxDepth: 1, perHostDelayMs: 1000 });

async function resolvePinned(url, lookup = dns.lookup) {
  const host = url.hostname.toLowerCase();
  if (net.isIP(host) === 4) {
    if (!isPublicIpv4(host)) throw new Error('Blocked non-public IP target');
    return host;
  }
  if (net.isIP(host) !== 0) throw new Error('Only public IPv4 destinations are currently supported');
  const records = await lookup(host, { all: true, verbatim: true });
  if (!Array.isArray(records) || !records.length) throw new Error('DNS target did not resolve');
  // Use a pinned public IPv4 address. Public IPv6 answers are ignored (not connected),
  // while any private/reserved IPv4 answer makes the hostname unsafe.
  const familyOf = record => record && typeof record.address === 'string' ? net.isIP(record.address) : 0;
  const ipv4 = records.filter(record => familyOf(record) === 4);
  if (records.some(record => ![4, 6].includes(familyOf(record))) ||
      ipv4.some(record => !isPublicIpv4(record.address)) || ipv4.length === 0) {
    throw new Error('DNS target has no safe public IPv4 destination');
  }
  return ipv4[0].address;
}

function requestOnce(url, address, options) {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? https : http;
    const req = transport.request({
      protocol: url.protocol, hostname: url.hostname, port: url.port || undefined,
      method: 'GET', path: url.pathname + url.search,
      headers: { 'user-agent': options.userAgent, accept: 'text/html,text/plain;q=0.9,*/*;q=0.1', 'accept-encoding': 'identity', connection: 'close' },
      lookup: (_hostname, lookupOptions, callback) => {
        // Node may request all DNS answers when autoSelectFamily is enabled.
        // Return the pinned address in the matching callback shape.
        if (lookupOptions && lookupOptions.all) callback(null, [{ address, family: 4 }]);
        else callback(null, address, 4);
      },
      timeout: options.timeoutMs
    }, res => {
      const chunks = [];
      let size = 0;
      res.on('data', chunk => {
        size += chunk.length;
        if (size > options.maxBytes) {
          req.destroy(new Error('Response exceeded crawler byte limit'));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('Crawler request timed out')));
    req.on('error', reject);
    req.end();
  });
}

async function safeRequest(input, options) {
  let url = validateUrlShape(input);
  for (let hop = 0; hop <= options.maxRedirects; hop++) {
    // Resolve once, reject mixed/private DNS answers, then pin the socket to that exact IP.
    if (options.beforeRequest && !(await options.beforeRequest(url))) throw new Error('Crawler policy rejected redirect target');
    const address = await resolvePinned(url, options.lookup || dns.lookup);
    const response = await (options.requestOnce || requestOnce)(url, address, options);
    if (![301, 302, 303, 307, 308].includes(response.status)) return { url, response };
    const location = response.headers && response.headers.location;
    if (!location || hop === options.maxRedirects) throw new Error('Crawler redirect limit reached or invalid redirect');
    url = validateUrlShape(new URL(location, url).toString());
  }
  throw new Error('Crawler redirect limit reached');
}

function decodeEntities(text) {
  return text.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)));
}

function extractHtml(html, pageUrl) {
  if (typeof html !== 'string') throw new TypeError('HTML must be text');
  const noindex = /<meta\b[^>]*name\s*=\s*["']?robots["']?[^>]*content\s*=\s*["'][^"']*noindex/i.test(html) ||
    /<meta\b[^>]*content\s*=\s*["'][^"']*noindex[^"']*["'][^>]*name\s*=\s*["']?robots/i.test(html);
  const title = decodeEntities((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [,''])[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 300);
  const canonicalMatch = html.match(/<link\b[^>]*rel\s*=\s*["']?canonical["']?[^>]*href\s*=\s*["']([^"']+)["']/i);
  let canonical = pageUrl;
  if (canonicalMatch) {
    try {
      const candidate = new URL(decodeEntities(canonicalMatch[1]), pageUrl);
      if (['http:', 'https:'].includes(candidate.protocol) && candidate.origin === new URL(pageUrl).origin) {
        canonical = candidate.toString();
      }
    } catch {}
  }
  const links = [];
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)) {
    try { const u = new URL(decodeEntities(match[1]), pageUrl); if (['http:','https:'].includes(u.protocol)) links.push(u.toString()); } catch {}
    if (links.length >= 200) break;
  }
  const text = decodeEntities(html
    .replace(/<(script|style|noscript|svg|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 150000);
  return { title, text, links, canonical, noindex };
}

function makeOptions(input = {}) {
  const opts = { ...DEFAULTS, ...input };
  for (const key of ['timeoutMs','maxBytes','maxRedirects','maxPages','maxDepth','perHostDelayMs']) {
    if (!Number.isInteger(opts[key]) || opts[key] < 0) throw new TypeError('Invalid crawler option: ' + key);
  }
  if (opts.maxPages < 1 || opts.maxPages > 100 || opts.maxDepth > 3 || opts.maxBytes < 1024 || opts.maxBytes > 5 * 1024 * 1024) {
    throw new RangeError('Crawler limits are outside safe bounds');
  }
  return opts;
}

async function crawl(startUrl, options = {}) {
  const opts = makeOptions(options);
  const start = validateUrlShape(startUrl);
  const startOrigin = start.origin;
  const queue = [{ url: start.toString(), depth: 0 }];
  const visited = new Set();
  const robotsCache = new Map();
  const lastHostRequest = new Map();
  const documents = [];
  const diagnostics = { blockedByRobots: 0, failedRequests: 0, robotsFetchFailures: 0, unsupportedContent: 0, emptyOrNoindex: 0, errors: [] };
  let fetchedPages = 0;
  const fetch = opts.safeRequest || safeRequest;

  async function getRobots(pageUrl) {
    const u = new URL(pageUrl);
    if (robotsCache.has(u.origin)) return robotsCache.get(u.origin);
    const robotsUrl = new URL('/robots.txt', u).toString();
    let policy;
    try {
      const { url, response } = await fetch(robotsUrl, { ...opts, beforeRequest: target => target.origin === u.origin });
      if (url.origin !== u.origin) throw new Error('Cross-origin robots redirect');
      const evaluated = evaluateRobotsResponse(response.status, response.body, opts.userAgent);
      policy = evaluated.policy;
      if (!evaluated.ok) {
        diagnostics.robotsFetchFailures++;
        const detail = evaluated.reason === 'robots-invalid'
          ? 'robots.txt response was invalid'
          : 'robots.txt returned HTTP ' + response.status;
        if (diagnostics.errors.length < 10) diagnostics.errors.push(detail);
      }
    } catch (error) {
      diagnostics.robotsFetchFailures++;
      policy = { rules: [{ type: 'disallow', path: '/' }], crawlDelay: null, sitemaps: [] };
      if (diagnostics.errors.length < 10) {
        diagnostics.errors.push('robots.txt fetch failed: ' + String(error && error.message || 'Network error').slice(0, 160));
      }
    }
    robotsCache.set(u.origin, policy);
    return policy;
  }

  while (queue.length && fetchedPages < opts.maxPages) {
    const item = queue.shift();
    let current;
    try { current = validateUrlShape(item.url); } catch { continue; }
    if (visited.has(current.toString())) continue;
    visited.add(current.toString());
    if (item.depth > opts.maxDepth) continue;
    if (item.depth > 0 && current.origin !== startOrigin) continue;
    const policy = await getRobots(current.toString());
    if (!isAllowed(current.pathname + current.search, policy)) { diagnostics.blockedByRobots++; continue; }
    const delay = Math.max(opts.perHostDelayMs, (policy.crawlDelay || 0) * 1000);
    const previous = lastHostRequest.get(current.origin) || 0;
    const wait = delay - (Date.now() - previous);
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    lastHostRequest.set(current.origin, Date.now());
    fetchedPages++;

    try {
      const { url: finalUrl, response } = await fetch(current.toString(), { ...opts, beforeRequest: async target => {
        if (target.origin !== startOrigin) return false;
        const targetPolicy = await getRobots(target.toString());
        return isAllowed(target.pathname + target.search, targetPolicy);
      } });
      if (finalUrl.origin !== startOrigin) { diagnostics.failedRequests++; continue; }
      const finalPolicy = await getRobots(finalUrl.toString());
      if (!isAllowed(finalUrl.pathname + finalUrl.search, finalPolicy)) { diagnostics.blockedByRobots++; continue; }
      if (response.status < 200 || response.status >= 300) { diagnostics.failedRequests++; diagnostics.errors.push('HTTP ' + response.status); continue; }
      const type = String(response.headers && response.headers['content-type'] || '').toLowerCase();
      if (!type.includes('text/html') && !type.includes('text/plain')) { diagnostics.unsupportedContent++; continue; }
      const page = type.includes('text/plain')
        ? { title: finalUrl.hostname, text: response.body.slice(0, 150000), links: [], canonical: finalUrl.toString(), noindex: false }
        : extractHtml(response.body, finalUrl.toString());
      const xRobots = String(response.headers && response.headers['x-robots-tag'] || '').toLowerCase();
      if (page.noindex || /(?:^|[,;\s])noindex(?:$|[,;\s])/.test(xRobots) || page.text.length < 40) { diagnostics.emptyOrNoindex++; continue; }
      documents.push({ id: page.canonical, title: page.title || finalUrl.hostname, url: finalUrl.toString(), text: page.text, sourceType: 'web' });
      if (item.depth < opts.maxDepth && type.includes('text/html')) {
        for (const link of page.links) {
          try {
            const next = validateUrlShape(link);
            if (next.origin === startOrigin && !visited.has(next.toString()) && queue.length < 500) {
              queue.push({ url: next.toString(), depth: item.depth + 1 });
            }
          } catch {}
        }
      }
    } catch (error) {
      diagnostics.failedRequests++;
      if (diagnostics.errors.length < 5) diagnostics.errors.push(String(error && error.message || 'Network error').slice(0, 180));
      if (opts.onError) opts.onError({ url: current.toString(), error: error.message });
    }
  }
  if (opts.knowledgeEngine && typeof opts.knowledgeEngine.addSource === 'function') {
    for (const doc of documents) opts.knowledgeEngine.addSource(doc);
  }
  return { startUrl: start.toString(), visited: visited.size, fetched: fetchedPages, indexed: documents.length, documents, diagnostics };
}

module.exports = { crawl, safeRequest, extractHtml, resolvePinned, makeOptions };
