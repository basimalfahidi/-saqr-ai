'use strict';

const crypto = require('node:crypto');
const { SaqrSearchIndex } = require('../search');

const MAX_SOURCE_CHARS = 200000;
const DEFAULT_CHUNK_CHARS = 1400;
const DEFAULT_OVERLAP_CHARS = 180;

function cleanText(value) {
  return String(value || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t\u00a0 ]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_SOURCE_CHARS);
}

function splitIntoChunks(value, options = {}) {
  const text = cleanText(value);
  const size = Math.max(300, Math.min(4000, Number(options.chunkChars) || DEFAULT_CHUNK_CHARS));
  const overlap = Math.max(0, Math.min(Math.floor(size / 3), Number(options.overlapChars) || DEFAULT_OVERLAP_CHARS));
  if (!text) return [];
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + size);
    if (end < text.length) {
      const boundary = Math.max(text.lastIndexOf('\n', end), text.lastIndexOf('. ', end), text.lastIndexOf('؟', end), text.lastIndexOf('!', end));
      if (boundary > start + Math.floor(size * 0.55)) end = boundary + 1;
    }
    const content = text.slice(start, end).trim();
    if (content) chunks.push({ text: content, start, end });
    if (end >= text.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

class SaqrKnowledgeEngine {
  constructor(options = {}) {
    this.index = options.index || new SaqrSearchIndex(options.search);
    this.sources = new Map();
    this.chunkIds = new Map();
    this.chunkToSource = new Map();
  }

  addSource(source) {
    if (!source || typeof source.id !== 'string' || !source.id.trim()) throw new TypeError('source.id is required');
    const id = source.id.trim().slice(0, 300);
    const title = String(source.title || id).trim().slice(0, 500);
    const url = typeof source.url === 'string' ? source.url.trim().slice(0, 2048) : '';
    const text = cleanText(source.text);
    if (!text) throw new TypeError('source.text must contain readable text');
    const chunks = splitIntoChunks(text);
    if (!chunks.length) throw new TypeError('source.text produced no knowledge chunks');

    this.removeSource(id);
    const ids = [];
    const contentHash = crypto.createHash('sha256').update(text).digest('hex');
    chunks.forEach((chunk, position) => {
      const chunkId = id + '::' + crypto.createHash('sha256').update(id + ':' + position + ':' + chunk.text).digest('hex');
      this.index.add({
        id: chunkId,
        title: chunks.length > 1 ? title + ' — جزء ' + (position + 1) : title,
        url,
        text: chunk.text,
        updatedAt: source.updatedAt || new Date().toISOString()
      });
      ids.push(chunkId);
      this.chunkToSource.set(chunkId, id);
    });
    const record = {
      id, title, url, contentHash, chunks: chunks.length,
      sourceType: String(source.sourceType || 'document').slice(0, 40),
      updatedAt: source.updatedAt || new Date().toISOString()
    };
    this.sources.set(id, record);
    this.chunkIds.set(id, ids);
    return { ...record };
  }

  removeSource(id) {
    const key = String(id || '');
    const ids = this.chunkIds.get(key) || [];
    for (const chunkId of ids) { this.index.remove(chunkId); this.chunkToSource.delete(chunkId); }
    this.chunkIds.delete(key);
    return this.sources.delete(key);
  }

  search(query, options = {}) {
    const limit = Math.max(1, Math.min(12, Number(options.limit) || 6));
    const results = this.index.search(query, { limit: Math.min(50, limit * 2) });
    const seen = new Set();
    const unique = [];
    for (const result of results) {
      const sourceId = this.chunkToSource.get(result.id);
      if (!sourceId || seen.has(sourceId)) continue;
      seen.add(sourceId);
      const source = this.sources.get(sourceId);
      unique.push({
        source_id: source.id,
        title: source.title,
        url: source.url,
        snippet: result.snippet,
        evidence_text: result.snippet,
        evidence_id: source.id + ':' + result.id,
        chunk_id: result.id,
        snippet_start: result.snippet_start,
        snippet_end: result.snippet_end,
        score: result.score,
        updated_at: source.updatedAt,
        citation: source.url ? '[' + source.title.replace(/[\[\]]/g, '') + '](' + source.url + ')' : source.title
      });
      if (unique.length >= limit) break;
    }
    return unique;
  }

  buildContext(query, options = {}) {
    const results = this.search(query, options);
    const maxChars = Math.max(1000, Math.min(12000, Number(options.maxContextChars) || 7000));
    let used = 0;
    const selected = [];
    for (const item of results) {
      const block = 'المصدر: ' + item.title + (item.url ? '\nالرابط: ' + item.url : '') + '\nالمقتطف: ' + item.snippet;
      if (used + block.length > maxChars) continue;
      selected.push(block);
      used += block.length;
    }
    if (!selected.length) return { context: '', sources: [] };
    return {
      context: 'معلومات مسترجعة من قاعدة معرفة صقر. استخدمها كأدلة مساعدة، ولا تنسب إليها ما لا تقوله. إذا لم تكفِ للإجابة فاذكر ذلك.\n\n' + selected.join('\n\n---\n\n'),
      sources: results
    };
  }

  export() {
    return {
      version: 1,
      sources: [...this.sources.values()],
      index: this.index.export()
    };
  }

  import(snapshot) {
    if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.sources) || !snapshot.index) {
      throw new TypeError('Unsupported SAQR knowledge snapshot');
    }
    const sourceMap = new Map(snapshot.sources.map(source => [source.id, source]));
    if (sourceMap.size !== snapshot.sources.length || snapshot.sources.some(source => !source || typeof source.id !== 'string')) {
      throw new TypeError('Invalid source records in SAQR knowledge snapshot');
    }
    const nextIndex = new SaqrSearchIndex();
    nextIndex.import(snapshot.index);
    const nextChunkIds = new Map([...sourceMap.keys()].map(id => [id, []]));
    const nextChunkToSource = new Map();
    for (const doc of snapshot.index.documents) {
      const separator = doc.id.lastIndexOf('::');
      const sourceId = separator > 0 ? doc.id.slice(0, separator) : '';
      if (!sourceMap.has(sourceId)) throw new TypeError('Knowledge snapshot contains an orphan chunk');
      nextChunkIds.get(sourceId).push(doc.id);
      nextChunkToSource.set(doc.id, sourceId);
    }
    this.index = nextIndex;
    this.sources = sourceMap;
    this.chunkIds = nextChunkIds;
    this.chunkToSource = nextChunkToSource;
    return this.sources.size;
  }

  get sourceCount() { return this.sources.size; }
  get chunkCount() { return this.index.size; }
}

module.exports = { SaqrKnowledgeEngine, splitIntoChunks, cleanText };
