'use strict';

function createDailyQuotaClient({ url, anonKey, limit = 40, fetchImpl = globalThis.fetch } = {}) {
  const baseUrl = String(url || '').replace(/\/$/, '');
  const key = String(anonKey || '');
  const dailyLimit = Number.isInteger(Number(limit)) && Number(limit) > 0 ? Number(limit) : 40;

  async function rpc(name, token, body) {
    if (!baseUrl || !key) throw new Error('Supabase quota storage is not configured');
    if (typeof token !== 'string' || !token.trim()) throw new Error('Authenticated access token is required');
    if (typeof fetchImpl !== 'function') throw new Error('Fetch implementation is unavailable');

    const response = await fetchImpl(baseUrl + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {
        apikey: key,
        authorization: 'Bearer ' + token,
        accept: 'application/json',
        'content-type': 'application/json'
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000)
    });
    const raw = await response.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch {}

    if (!response.ok) {
      const error = new Error(data && (data.message || data.error || data.hint) || 'Supabase quota request failed');
      error.status = response.status;
      throw error;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !Number.isFinite(Number(row.used)) || !Number.isFinite(Number(row.quota_limit))) {
      throw new Error('Supabase returned an invalid quota response');
    }
    return {
      allowed: typeof row.allowed === 'boolean' ? row.allowed : undefined,
      used: Number(row.used),
      limit: Number(row.quota_limit),
      resetsAt: row.resets_at || null
    };
  }

  return Object.freeze({
    consume(token) {
      return rpc('saqr_consume_daily_quota', token, { p_limit: dailyLimit });
    },
    get(token) {
      return rpc('saqr_get_daily_quota', token, { p_limit: dailyLimit });
    }
  });
}

module.exports = { createDailyQuotaClient };
