'use strict';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class EngineeringMemoryClient {
  constructor({ url, serviceRoleKey, fetchImpl = fetch } = {}) {
    this.url = String(url || '').replace(/\\/+$/, '');
    this.serviceRoleKey = serviceRoleKey || '';
    this.fetchImpl = fetchImpl;
  }
  async getState(ownerUserId) {
    if (!this.url || !this.serviceRoleKey) { const e = new Error('Engineering memory backend is not configured'); e.code = 'not_configured'; throw e; }
    if (!UUID.test(String(ownerUserId || ''))) { const e = new TypeError('A verified owner UUID is required'); e.code = 'invalid_owner'; throw e; }
    const response = await this.fetchImpl(this.url + '/rest/v1/rpc/saqr_engineering_get_state', {
      method: 'POST', headers: { apikey: this.serviceRoleKey, authorization: 'Bearer ' + this.serviceRoleKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ p_owner_user_id: ownerUserId }), signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) { const e = new Error('Engineering memory read failed (' + response.status + ')'); e.status = response.status; throw e; }
    const state = await response.json();
    if (!state || typeof state !== 'object' || Array.isArray(state) || !state.backlog || !Array.isArray(state.cycles) || !Array.isArray(state.memory)) throw new Error('Engineering memory returned an invalid state payload');
    return state;
  }
}
module.exports = { EngineeringMemoryClient, UUID };
