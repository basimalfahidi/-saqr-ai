'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { PrivateFileStore } = require('./file-store');

async function run() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'saqr-private-store-'));
  const directory = path.join(root, 'private-index');
  const store = new PrivateFileStore({ directory, maxBytes: 1024 * 1024 });
  const snapshot = { version: 1, documents: [{ id: 'doc-1', title: 'عنوان', text: 'محتوى خاص', url: '' }] };

  try {
    assert.equal(await store.load(), null);
    const saved = await store.save(snapshot);
    assert.equal(saved.documents, 1);
    assert.deepEqual(await store.load(), snapshot);

    const dirStat = await fs.stat(directory);
    const fileStat = await fs.stat(path.join(directory, 'search-index-v1.json'));
    if (process.platform !== 'win32') {
      assert.equal(dirStat.mode & 0o777, 0o700);
      assert.equal(fileStat.mode & 0o777, 0o600);
    }

    await assert.rejects(() => store.save({ version: 2, documents: [] }), /Invalid/);
    await assert.rejects(() => store.save({ version: 1, documents: [{ id: '', title: '', text: '' }] }), /Invalid/);

    const tiny = new PrivateFileStore({ directory: path.join(root, 'tiny'), maxBytes: 10 });
    await assert.rejects(() => tiny.save(snapshot), /exceeds storage limit/);

    await store.clear();
    assert.equal(await store.load(), null);
    console.log('SAQR private file storage tests passed');
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
