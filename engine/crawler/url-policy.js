'use strict';

const dns = require('node:dns/promises');
const net = require('node:net');

const BLOCKED_IPV4 = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10],
  ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4]
];

function ipv4Number(address) {
  return address.split('.').reduce((value, part) => ((value << 8) | Number(part)) >>> 0, 0);
}

function inCidr(address, network, bits) {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipv4Number(address) & mask) === (ipv4Number(network) & mask);
}

function isPublicIpv4(address) {
  if (net.isIP(address) !== 4) return false;
  return !BLOCKED_IPV4.some(([network, bits]) => inCidr(address, network, bits));
}

function validateUrlShape(input) {
  let url;
  try { url = new URL(input); }
  catch { throw new TypeError('Crawler URL must be a valid absolute URL'); }

  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Crawler only accepts HTTP(S) URLs');
  if (url.username || url.password) throw new Error('Crawler URLs must not contain credentials');
  if (url.port && !['80', '443'].includes(url.port)) throw new Error('Crawler URL uses a disallowed port');
  if (!url.hostname || url.hostname.endsWith('.') || url.hostname.includes('%')) {
    throw new Error('Crawler URL has an invalid hostname');
  }

  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') ||
      host.endsWith('.internal') || !host.includes('.') && net.isIP(host) === 0) {
    throw new Error('Crawler refuses local or non-public hostnames');
  }
  if (net.isIP(host) === 4 && !isPublicIpv4(host)) throw new Error('Crawler refuses non-public IP addresses');
  if (net.isIP(host) === 6) throw new Error('IPv6 crawler targets are disabled until full address-policy support is enabled');
  return url;
}

async function validateCrawlUrl(input, options = {}) {
  const url = validateUrlShape(input);
  const host = url.hostname.toLowerCase();
  const lookup = options.lookup || dns.lookup;

  if (net.isIP(host) === 4) {
    if (!isPublicIpv4(host)) throw new Error('Crawler refuses non-public IP addresses');
    return url;
  }

  const records = await lookup(host, { all: true, verbatim: true });
  if (!Array.isArray(records) || records.length === 0) throw new Error('Crawler hostname did not resolve');
  // Pin an IPv4 answer only. Ignore IPv6 answers rather than failing dual-stack hosts,
  // but reject the entire hostname if any IPv4 answer is private or reserved.
  const familyOf = record => record && typeof record.address === 'string' ? net.isIP(record.address) : 0;
  const ipv4 = records.filter(record => familyOf(record) === 4);
  if (records.some(record => ![4, 6].includes(familyOf(record))) ||
      ipv4.some(record => !isPublicIpv4(record.address)) || ipv4.length === 0) {
    throw new Error('Crawler hostname resolves to a non-public or unsupported destination; a public IPv4 answer is required');
  }
  return url;
}

module.exports = { validateCrawlUrl, validateUrlShape, isPublicIpv4 };
