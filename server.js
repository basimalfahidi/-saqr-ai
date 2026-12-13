// خادم صقر (Render). بدون مكتبات، يحتاج Node 18 أو أحدث.
// الواجهة على GitHub Pages تتصل بهذا الخادم عبر POST /api/chat
// المزوّد الافتراضي: Google Gemini (مستوى مجاني). لا يُستخدم OpenAI إطلاقاً.
const http = require('http'), fs = require('fs'), path = require('path');

const PORT = process.env.PORT || 3000;
const LIMIT = +process.env.DAILY_LIMIT || 40;
const SELF = (process.env.SELF_URL || 'https://saqr-ai.onrender.com').replace(/\/$/, '');
// اختياري: أصول مسموحة مفصولة بفواصل، مثل https://username.github.io
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);

const GEMINI_KEY = process.env.GEMINI_API_KEY;
// نموذج مجاني (مستقر) حسب صفحة أسعار Gemini API. للتغيير: متغير GEMINI_MODEL في Render
// مثال لنموذج أذكى ومجاني أيضاً: gemini-3.5-flash
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
// احتياطي اختياري فقط إذا لم يوجد مفتاح Gemini
const CLAUDE_KEY = process.env.ANTHROPIC_API_KEY;
const CLAUDE_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

// ملفات الواجهة في جذر المشروع. نخدم هذه الملفات فقط حتى لا ينكشف server.js أو غيره.
const ROOT = __dirname;
const STATIC = {
  '/': 'index.html', '/index.html': 'index.html',
  '/manifest.webmanifest': 'manifest.webmanifest', '/icon.svg': 'icon.svg', '/sw.js': 'sw.js',
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };

function originOk(o) {
  if (!o) return false;
  if (o === SELF) return true;
  if (ALLOWED.length) return ALLOWED.includes(o);
  return /^https:\/\/[a-z0-9-]+\.github\.io$/i.test(o) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
}
function cors(req, res) {
  const o = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (originOk(o)) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}

const hits = new Map();
function limited(ip) {
  const day = new Date().toISOString().slice(0, 10), k = ip + '|' + day;
  const n = (hits.get(k) || 0) + 1;
  hits.set(k, n);
  if (hits.size > 5000) for (const x of hits.keys()) if (!x.endsWith(day)) hits.delete(x);
  return n > LIMIT;
}

// دمج الرسائل المتتالية بنفس الدور، وضمان البداية برسالة مستخدم
function normalize(msgs) {
  const out = [];
  for (const m of msgs) {
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += '\n\n' + m.content;
    else out.push({ role: m.role, content: m.content });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

class UpstreamError extends Error {
  constructor(msg, status) { super(msg); this.status = status; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function callGemini(msgs) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const body = JSON.stringify({ contents: msgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) });
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, {
      method: 'POST', signal: AbortSignal.timeout(60000),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_KEY }, body,
    });
    let j = {};
    try { j = await r.json(); } catch {}
    if (r.ok) {
      const parts = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
      const text = (parts || []).map(p => p.text || '').join('').trim();
      if (!text) throw new UpstreamError('gemini: empty response' + (j.promptFeedback && j.promptFeedback.blockReason ? ' (' + j.promptFeedback.blockReason + ')' : ''), 502);
      return text;
    }
    // إعادة محاولة واحدة عند ضغط مؤقت على الخدمة
    if ((r.status === 503 || r.status === 500) && attempt === 0) { await sleep(1500); continue; }
    throw new UpstreamError('gemini ' + r.status + ': ' + (j.error && j.error.message), r.status);
  }
}

async function callClaude(msgs) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: AbortSignal.timeout(60000),
    headers: { 'content-type': 'application/json', 'x-api-key': CLAUDE_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: 1024, messages: msgs }),
  });
  let j = {};
  try { j = await r.json(); } catch {}
  if (!r.ok) throw new UpstreamError('claude ' + r.status + ': ' + (j.error && j.error.message), r.status);
  const text = (j.content || []).map(b => b.text || '').join('').trim();
  if (!text) throw new UpstreamError('claude: empty response', 502);
  return text;
}

function provider() { return GEMINI_KEY ? 'gemini' : CLAUDE_KEY ? 'claude' : null; }

function send(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((ok, no) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 100000) { no(new Error('big')); req.destroy(); } });
    req.on('end', () => ok(s));
    req.on('error', no);
  });
}

async function chat(req, res) {
  if (req.headers.origin && !originOk(req.headers.origin)) return send(res, 403, { error: 'أصل غير مسموح' });
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (limited(ip)) return send(res, 429, { error: 'وصلت الحد اليومي. ارجع بكرة 🦅' });
  let b;
  try { b = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'طلب غير صالح' }); }
  const ok = b && Array.isArray(b.messages) && b.messages.length > 0 && b.messages.length <= 20 &&
    b.messages.every(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length <= 8000);
  if (!ok) return send(res, 400, { error: 'رسائل غير صالحة' });
  const p = provider();
  if (!p) return send(res, 503, { error: 'ما فيه مفتاح GEMINI_API_KEY مضبوط على الخادم' });
  const msgs = normalize(b.messages);
  if (!msgs.length) return send(res, 400, { error: 'رسائل غير صالحة' });
  // حقل model القادم من الواجهة يُتجاهل: Gemini هو المزوّد دائماً
  try {
    const text = p === 'gemini' ? await callGemini(msgs) : await callClaude(msgs);
    send(res, 200, { text, model: p === 'gemini' ? GEMINI_MODEL : CLAUDE_MODEL });
  } catch (e) {
    console.error(e.message);
    if (e.status === 429) return send(res, 429, { error: 'وصلنا حد الاستخدام المجاني من Gemini. جرّب بعد قليل.' });
    send(res, 502, { error: 'تعذّر الرد من النموذج' });
  }
}

http.createServer(async (req, res) => {
  cors(req, res);
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.method === 'POST' && url.pathname === '/api/chat') return chat(req, res);
  if (req.method === 'GET' && url.pathname === '/api/health') {
    const p = provider();
    return send(res, 200, { ok: true, service: 'saqr', provider: p, model: p === 'gemini' ? GEMINI_MODEL : p === 'claude' ? CLAUDE_MODEL : null, models: p ? [p] : [], time: new Date().toISOString() });
  }
  if (req.method !== 'GET') return send(res, 405, { error: 'غير مسموح' });
  const name = STATIC[url.pathname];
  if (!name) return send(res, 404, { error: 'غير موجود' });
  fs.readFile(path.join(ROOT, name), (e, data) => {
    if (e) return send(res, 404, { error: 'غير موجود' });
    res.writeHead(200, { 'content-type': TYPES[path.extname(name)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, '0.0.0.0', () => console.log('صقر يحلّق على المنفذ ' + PORT + ' | المزوّد: ' + (provider() || 'غير مضبوط')));
