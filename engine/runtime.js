'use strict';

const { SaqrKnowledgeEngine } = require('./knowledge/pipeline');
const { KnowledgeFileStore } = require('./storage/knowledge-store');
const { crawl } = require('./crawler/fetcher');

class SaqrEngine {
  constructor(options = {}) {
    if (!options.storageDirectory && !options.store) throw new TypeError('storageDirectory or store is required');
    this.knowledge = options.knowledgeEngine || new SaqrKnowledgeEngine();
    this.store = options.store || new KnowledgeFileStore({ directory: options.storageDirectory });
    this.loaded = false;
  }

  async load() {
    const snapshot = await this.store.load();
    if (snapshot) this.knowledge.import(snapshot);
    this.loaded = true;
    return { sources: this.knowledge.sourceCount, chunks: this.knowledge.chunkCount };
  }

  async save() {
    if (!this.loaded) await this.load();
    return this.store.save(this.knowledge.export());
  }

  async crawl(url, options = {}) {
    if (!this.loaded) await this.load();
    const result = await crawl(url, { ...options, knowledgeEngine: this.knowledge });
    if (result.indexed) await this.save();
    return { startUrl: result.startUrl, visited: result.visited, fetched: result.fetched, indexed: result.indexed, sources: this.knowledge.sourceCount, chunks: this.knowledge.chunkCount, diagnostics: result.diagnostics };
  }

  async search(query, options = {}) {
    if (this.store && typeof this.store.search === 'function') {
      return this.store.search(query, options);
    }
    if (!this.loaded) await this.load();
    return this.knowledge.search(query, options);
  }

  async answerContext(query, options = {}) {
    const results = await this.search(query, options);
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
}

module.exports = { SaqrEngine };
