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
    if (!this.loaded) await this.load();
    return this.knowledge.search(query, options);
  }

  async answerContext(query, options = {}) {
    if (!this.loaded) await this.load();
    return this.knowledge.buildContext(query, options);
  }
}

module.exports = { SaqrEngine };
