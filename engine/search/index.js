'use strict';

const { tokenize } = require('./tokenize');

class SaqrSearchIndex {
  constructor(options = {}) {
    this.k1 = Number.isFinite(options.k1) ? options.k1 : 1.2;
    this.b = Number.isFinite(options.b) ? options.b : 0.75;
    this.documents = new Map();
    this.postings = new Map();
    this.totalLength = 0;
  }

  add(document) {
    if (!document || typeof document.id !== 'string' || !document.id.trim()) {
      throw new TypeError('document.id must be a non-empty string');
    }
    const id = document.id.trim();
    this.remove(id);
    const title = String(document.title || '').slice(0, 500);
    const text = String(document.text || '').slice(0, 200000);
    const terms = tokenize(title + ' ' + title + ' ' + text);
    const frequencies = new Map();
    for (const term of terms) frequencies.set(term, (frequencies.get(term) || 0) + 1);
    const record = {
      id,
      title,
      url: typeof document.url === 'string' ? document.url.slice(0, 2048) : '',
      text,
      terms: frequencies,
      length: terms.length,
      updatedAt: document.updatedAt || new Date().toISOString()
    };
    this.documents.set(id, record);
    this.totalLength += record.length;
    for (const [term, frequency] of frequencies) {
      if (!this.postings.has(term)) this.postings.set(term, new Map());
      this.postings.get(term).set(id, frequency);
    }
    return id;
  }

  remove(id) {
    const previous = this.documents.get(id);
    if (!previous) return false;
    this.totalLength -= previous.length;
    for (const term of previous.terms.keys()) {
      const posting = this.postings.get(term);
      if (!posting) continue;
      posting.delete(id);
      if (!posting.size) this.postings.delete(term);
    }
    this.documents.delete(id);
    return true;
  }

  search(query, options = {}) {
    const terms = [...new Set(tokenize(query))];
    const limit = Math.max(1, Math.min(50, Number(options.limit) || 10));
    if (!terms.length || !this.documents.size) return [];
    const averageLength = this.totalLength / this.documents.size || 1;
    const scores = new Map();
    const n = this.documents.size;

    for (const term of terms) {
      const posting = this.postings.get(term);
      if (!posting) continue;
      const df = posting.size;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      for (const [id, frequency] of posting) {
        const doc = this.documents.get(id);
        const denominator = frequency + this.k1 * (1 - this.b + this.b * doc.length / averageLength);
        const score = idf * (frequency * (this.k1 + 1)) / denominator;
        scores.set(id, (scores.get(id) || 0) + score);
      }
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit)
      .map(([id, score]) => {
        const doc = this.documents.get(id);
        const positions = terms
          .map(term => doc.text.toLocaleLowerCase().indexOf(term.toLocaleLowerCase()))
          .filter(position => position >= 0);
        const matchPosition = positions.length ? Math.min(...positions) : 0;
        const snippetStart = Math.max(0, Math.min(doc.text.length - 1, matchPosition - 90));
        const snippetEnd = Math.min(doc.text.length, snippetStart + 280);
        return {
          id: doc.id,
          title: doc.title,
          url: doc.url,
          snippet: doc.text.slice(snippetStart, snippetEnd),
          snippet_start: snippetStart,
          snippet_end: snippetEnd,
          score: Number(score.toFixed(6)),
          updatedAt: doc.updatedAt
        };
      });
  }

  export() {
    return {
      version: 1,
      documents: [...this.documents.values()].map(doc => ({
        id: doc.id, title: doc.title, url: doc.url, text: doc.text, updatedAt: doc.updatedAt
      }))
    };
  }

  import(snapshot) {
    if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.documents)) {
      throw new TypeError('Unsupported SAQR search index snapshot');
    }
    this.documents.clear();
    this.postings.clear();
    this.totalLength = 0;
    for (const document of snapshot.documents) this.add(document);
    return this.documents.size;
  }

  get size() {
    return this.documents.size;
  }
}

module.exports = { SaqrSearchIndex };
