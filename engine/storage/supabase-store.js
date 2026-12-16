'use strict';

const MAX_BYTES = 100 * 1024 * 1024;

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
    const response = await this.fetchImpl(this.url + '/rest/v1/saqr_engine_snapshots?on_conflict=user_id', {
      method: 'POST',
      headers: this.headers({ prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ user_id: this.userId, snapshot, updated_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error('Supabase snapshot write failed (' + response.status + ')');
    return { bytes, sources: snapshot.sources.length, chunks: snapshot.index.documents.length, persistent: true };
  }
}

module.exports = { SupabaseSnapshotStore, MAX_BYTES };
