'use strict';

const { filterRelevantSources } = require('../../lib/source-relevance');

const MAX_BYTES = 100 * 1024 * 1024;

// Remove conversational instructions and Arabic function words before FTS.
// Keep the actual subject terms so long natural-language questions retrieve focused sources.
const KNOWLEDGE_STOP_WORDS = new Set([
  'ابحث','بحث','ابحثوا','لي','لنا','عندي','معرفتي','المحفوظة','المحفوظ','المحفوظات','قاعدة',
  'استخرج','استخراج','اقتباس','اقتباسا','اقتباسات','حرفي','حرفيا','حرفية','صفحة','صفحه','معرفة',
  'استخدم','تستخدم','استخدام','معلوماتك','العامة','عامة','اذا','إذا','لم','تجد','نص','محفوظا','فقل','بوضوح','لا','اسم','المصدر','اعرض','صقر','رابطه','نصا',
  'عن','في','من','الى','إلى','على','مع','ما','ماذا','وش','كيف','هل','هو','هي','هذا','هذه',
  'ذلك','تلك','الذي','التي','ثم','و','او','أو','واذكر','اذكر','اشرح','شرح','وضح','وضحلي',
  'اهم','أهم','معلومات','معلومة','المعلومات','المصادر','مصادر','مصدر','روابط','رابط',
  'اعطني','عطني','اعرض','اعرضلي','فضلا','رجاء','لو','سمحت','بخصوص','حول','بشأن','روابطها','ذكر','واشرح','ويذكر','واذكر'
]);
function normalizeArabicMatchText(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function hasRelevantTitle(title, query) {
  const queryTerms = normalizeArabicMatchText(query).split(/\s+/).filter(Boolean);
  const titleTerms = new Set(normalizeArabicMatchText(title).split(/\s+/).filter(Boolean)
    .map(term => term.startsWith('ال') && term.length > 3 ? term.slice(2) : term));
  const matched = queryTerms.filter(term => titleTerms.has(term.startsWith('ال') && term.length > 3 ? term.slice(2) : term)).length;
  return queryTerms.length > 0 && matched / queryTerms.length >= 0.5;
}

function buildKnowledgeSearchQuery(value) {
  const words = String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
    .match(/[\p{L}\p{N}]{2,}/gu) || [];
  const expandedWords = words.flatMap(word => {
    let term = word.length > 3 && word.startsWith('و') ? word.slice(1) : word;
    if (KNOWLEDGE_STOP_WORDS.has(term)) return [];
    const variants = [term];
    // Arabic FTS uses the "simple" dictionary, so it does not remove the
    // definite article. Search both the stored form and its article-free form.
    if (term.length > 4 && term.startsWith('ال')) {
      const withoutArticle = term.slice(2);
      if (!KNOWLEDGE_STOP_WORDS.has(withoutArticle)) variants.push(withoutArticle);
    }
    return variants;
  });
  const terms = [...new Set(expandedWords)];
  return (terms.length ? terms : words).slice(0, 24).join(' ');
}

class SupabaseSnapshotStore {
  constructor(options = {}) {
    if (!options.url || !options.anonKey || !options.accessToken || !options.userId) {
      throw new TypeError('Supabase URL, publishable key, user token and user ID are required');
    }
    this.url = options.url.replace(/\/+$/, '');
    this.anonKey = options.anonKey;
    this.accessToken = options.accessToken;
    this.userId = options.userId;
    this.fetchImpl = options.fetchImpl || fetch;
  }

  headers(extra = {}) {
    return {
      apikey: this.anonKey,
      authorization: 'Bearer ' + this.accessToken,
      'content-type': 'application/json',
      ...extra
    };
  }

  validate(snapshot) {
    if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.sources) ||
        !snapshot.index || snapshot.index.version !== 1 || !Array.isArray(snapshot.index.documents)) {
      throw new TypeError('Invalid SAQR knowledge snapshot');
    }
    const bytes = Buffer.byteLength(JSON.stringify(snapshot), 'utf8');
    if (bytes > MAX_BYTES) throw new RangeError('SAQR snapshot exceeds the 100 MB hosted storage limit');
    return bytes;
  }

  async load() {
    const query = 'select=snapshot&user_id=eq.' + encodeURIComponent(this.userId) + '&limit=1';
    const response = await this.fetchImpl(this.url + '/rest/v1/saqr_engine_snapshots?' + query, {
      method: 'GET', headers: this.headers({ accept: 'application/json' }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error('Supabase snapshot read failed (' + response.status + ')');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Supabase snapshot response is invalid');
    if (!rows.length) return null;
    this.validate(rows[0].snapshot);
    return rows[0].snapshot;
  }

  async save(snapshot) {
    const bytes = this.validate(snapshot);
    const response = await this.fetchImpl(this.url + '/rest/v1/rpc/save_saqr_knowledge_snapshot', {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ snapshot_data: snapshot }),
      signal: AbortSignal.timeout(45000)
    });
    if (!response.ok) throw new Error('Supabase knowledge snapshot write failed (' + response.status + ')');
    let result;
    try { result = await response.json(); }
    catch { throw new Error('Supabase knowledge snapshot write returned no verification payload'); }
    const sources = Number(result && result.sources);
    const chunks = Number(result && result.chunks);
    const expectedSources = snapshot.sources.length;
    const expectedChunks = snapshot.index.documents.length;
    const expectedIndexed = expectedChunks > 0;
    if (!result || result.persistent !== true || !Number.isInteger(sources) ||
        !Number.isInteger(chunks) || sources !== expectedSources || chunks !== expectedChunks ||
        result.indexed !== expectedIndexed) {
      throw new Error('Supabase knowledge snapshot persistence verification failed: ' +
        JSON.stringify({ expectedSources, expectedChunks, result }));
    }
    return { bytes, sources, chunks, persistent: true, indexed: expectedIndexed };
  }

  async stats() {
    const response = await this.fetchImpl(this.url + '/rest/v1/rpc/get_saqr_knowledge_stats', {
      method: 'POST',
      headers: this.headers(),
      body: '{}',
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Supabase knowledge stats failed (' + response.status + ')');
    const result = await response.json();
    if (!result || typeof result !== 'object') throw new Error('Supabase knowledge stats response is invalid');
    return { sources: Number(result.sources) || 0, chunks: Number(result.chunks) || 0 };
  }

  async search(query, options = {}) {
    const value = buildKnowledgeSearchQuery(typeof query === 'string' ? query.trim().slice(0, 500) : '');
    if (!value) return [];
    const limit = Math.max(1, Math.min(12, Number(options.limit) || 6));
    const response = await this.fetchImpl(this.url + '/rest/v1/rpc/search_saqr_knowledge_v2', {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ query_text: value, result_limit: 12 }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Supabase knowledge search failed (' + response.status + ')');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Supabase knowledge search response is invalid');
    const seen = new Set();
    const uniqueRows = rows.filter(row => {
      if (!row || !row.source_id) return false;
      const key = String(row.chunk_id || row.source_id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map(row => ({ ...row, snippet: String(row.content || '') }));
    const relevantRows = filterRelevantSources(query, uniqueRows, { limit: 12 });
    // PostgreSQL FTS already ranked these rows for the user's expanded query.
    // If strict snippet coverage rejects every row from a long conversational
    // prompt, retain only results whose title matches at least two subject terms.
    const titleFallbackRows = (() => {
      const titleTerms = new Set(buildKnowledgeSearchQuery(query).split(/\s+/).map(normalizeArabicMatchText).filter(Boolean));
      return uniqueRows.filter(row => {
        const candidateTitle = new Set(normalizeArabicMatchText(row.title).split(/\s+/).filter(Boolean));
        let matches = 0;
        for (const term of titleTerms) {
          const bare = term.length > 3 && term.startsWith('ال') ? term.slice(2) : term;
          if (candidateTitle.has(term) || candidateTitle.has(bare)) matches += 1;
        }
        return matches >= 2;
      });
    })();
    const acceptedRows = [...new Map([...relevantRows, ...titleFallbackRows].map(row => [String(row.chunk_id || row.source_id), row])).values()];
    return acceptedRows.slice(0, limit).map(row => {
      const score = Number(row.score) || 0;
      return {
        source_id: row.source_id,
        title: row.title,
        url: row.url,
        snippet: String(row.content || ''),
        evidence_text: String(row.content || '').slice(0, 2400),
        evidence_id: String(row.source_id) + ':' + String(row.chunk_id || ''),
        chunk_id: String(row.chunk_id || ''),
        content_length: Number(row.content_length) || String(row.content || '').length,
        content_truncated: row.content_truncated === true,
        quoteable: typeof row.content === 'string' && row.content.trim().length >= 8,
        score,
        updated_at: row.updated_at,
        citation: row.url ? '[' + String(row.title || 'المصدر').replace(/[\\[\\]]/g, '') + '](' + row.url + ')' : String(row.title || 'المصدر')
      };
    });
  }
}

module.exports = { SupabaseSnapshotStore, MAX_BYTES, buildKnowledgeSearchQuery };
