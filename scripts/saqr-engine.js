#!/usr/bin/env node
'use strict';

const os = require('node:os');
const path = require('node:path');
const { SaqrEngine } = require('../engine/runtime');

function usage() {
  process.stdout.write([
    'SAQR-AI-1 local search engine',
    'Usage:',
    '  npm run saqr-engine -- crawl https://example.com [maxPages]',
    '  npm run saqr-engine -- search "عبارة البحث"',
    '  npm run saqr-engine -- stats',
    '',
    'Data is stored privately outside the repository in ~/.saqr-ai-1 by default.',
    ''
  ].join('\n'));
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === 'help' || command === '--help') return usage();
  const directory = process.env.SAQR_DATA_DIR || path.join(os.homedir(), '.saqr-ai-1');
  const engine = new SaqrEngine({ storageDirectory: directory });
  const loaded = await engine.load();

  if (command === 'crawl') {
    const url = args[0];
    if (!url) return usage();
    const maxPages = args[1] === undefined ? 10 : Number(args[1]);
    const result = await engine.crawl(url, { maxPages, maxDepth: 1, perHostDelayMs: 1000 });
    process.stdout.write(JSON.stringify({ ok: true, ...result }, null, 2) + '\n');
    return;
  }
  if (command === 'search') {
    const query = args.join(' ').trim();
    if (!query) return usage();
    const results = await engine.search(query, { limit: 10 });
    process.stdout.write(JSON.stringify({ ok: true, count: results.length, results }, null, 2) + '\n');
    return;
  }
  if (command === 'stats') {
    process.stdout.write(JSON.stringify({ ok: true, ...loaded, storageDirectory: directory }, null, 2) + '\n');
    return;
  }
  usage();
  process.exitCode = 2;
}

main().catch(error => {
  process.stderr.write('SAQR engine error: ' + error.message + '\n');
  process.exitCode = 1;
});
