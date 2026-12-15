'use strict';

const net = require('node:net');

function createDailyLimiter(limit, clock = () => new Date()) {
  const hits = new Map();
  const currentDay = () => clock().toISOString().slice(0, 10);
  const identityFor = (userId, ip) => typeof userId === 'string' && userId
    ? 'user:' + userId
    : 'ip:' + (ip || 'unknown');
  const keyFor = (userId, ip) => identityFor(userId, ip) + '|' + currentDay();

  function increment(userId, ip) {
    const key = keyFor(userId, ip);
    const count = (hits.get(key) || 0) + 1;
    hits.set(key, count);
    if (hits.size > 5000) {
      const day = currentDay();
      for (const oldKey of hits.keys()) if (!oldKey.endsWith('|' + day)) hits.delete(oldKey);
    }
    return count;
  }

  return {
    isLimited(userId, ip) { return increment(userId, ip) > limit; },
    getUsed(userId, ip) { return Math.min(hits.get(keyFor(userId, ip)) || 0, limit); }
  };
}

function getTrustedClientIp(req) {
  const forwarded = String(req.headers && req.headers['x-forwarded-for'] || '')
    .split(',').map(value => value.trim()).filter(value => net.isIP(value));
  if (forwarded.length) return forwarded[forwarded.length - 1];
  const remote = String(req.socket && req.socket.remoteAddress || '').trim();
  return net.isIP(remote) ? remote : 'unknown';
}

function getBearerToken(header) {
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return '';
  const token = header.slice(7).trim();
  return token && token.length <= 8192 ? token : '';
}

module.exports = { createDailyLimiter, getTrustedClientIp, getBearerToken };
