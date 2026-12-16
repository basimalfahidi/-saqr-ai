'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { KnowledgeFileStore } = require('./knowledge-store');
const { SaqrKnowledgeEngine } = require('../knowledge/pipeline');

(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'saqr-knowledge-'));
  try {
    const store = new KnowledgeFileStore({ directory: dir });
    const engine = new SaqrKnowledgeEngine();
    engine.addSource({ id: 'doc-1', title: 'اختبار', url: 'https://example.com', text: 'هذه معلومات صقر التجريبية للبحث والاسترجاع.' });
    const saved = await store.save(engine.export());
    assert.equal(saved.sources, 1);
    const loaded = await store.load();
    const restored = new SaqrKnowledgeEngine();
    restored.import(loaded);
    assert.equal(restored.sourceCount, 1);
    assert.equal(restored.search('معلومات صقر').length, 1);
    const fileStat = await fs.stat(path.join(dir, 'saqr-knowledge-v1.json'));
    assert.equal(fileStat.mode & 0o777, 0o600);
    await assert.rejects(() => store.save({ version: 9 }));
    console.log('knowledge store tests passed');
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
