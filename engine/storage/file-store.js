'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const SNAPSHOT_VERSION = 1;
const DEFAULT_MAX_BYTES = 256 * 1024 * 1024;

function validateSnapshot(snapshot) {
  if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.documents)) {
    throw new TypeError('Invalid SAQR search snapshot');
  }
  for (const doc of snapshot.documents) {
    if (!doc || typeof doc.id !== 'string' || !doc.id.trim() ||
        typeof doc.title !== 'string' || typeof doc.text !== 'string') {
      throw new TypeError('Invalid document in SAQR search snapshot');
    }
  }
  return snapshot;
}

class PrivateFileStore {
  constructor(options = {}) {
    if (!options.directory) throw new TypeError('A private storage directory is required');
    this.directory = path.resolve(options.directory);
    this.file = path.join(this.directory, 'search-index-v1.json');
    this.maxBytes = Number.isSafeInteger(options.maxBytes) && options.maxBytes > 0
      ? options.maxBytes : DEFAULT_MAX_BYTES;
  }

  async prepare() {
    await fs.mkdir(this.directory, { recursive: true, mode: 0o700 });
    await fs.chmod(this.directory, 0o700);
    const info = await fs.lstat(this.directory);
    if (!info.isDirectory() || info.isSymbolicLink()) {
      throw new Error('Private storage path must be a real directory');
    }
  }

  async save(snapshot) {
    validateSnapshot(snapshot);
    await this.prepare();
    const data = Buffer.from(JSON.stringify(snapshot), 'utf8');
    if (data.length > this.maxBytes) throw new RangeError('SAQR search snapshot exceeds storage limit');

    try {
      const current = await fs.lstat(this.file);
      if (current.isSymbolicLink() || !current.isFile()) {
        throw new Error('Search index path is not a regular file');
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    const temporary = path.join(this.directory, '.search-index-' + process.pid + '-' + Date.now() + '.tmp');
    let handle;
    try {
      handle = await fs.open(temporary, 'wx', 0o600);
      await handle.writeFile(data);
      await handle.sync();
      await handle.close();
      handle = null;
      await fs.rename(temporary, this.file);
      await fs.chmod(this.file, 0o600);
      try {
        const dir = await fs.open(this.directory, 'r');
        await dir.sync();
        await dir.close();
      } catch {}
    } finally {
      if (handle) await handle.close().catch(() => {});
      await fs.unlink(temporary).catch(() => {});
    }
    return { bytes: data.length, documents: snapshot.documents.length };
  }

  async load() {
    await this.prepare();
    let info;
    try { info = await fs.lstat(this.file); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    if (info.isSymbolicLink() || !info.isFile()) throw new Error('Search index path is not a regular file');
    if (info.size > this.maxBytes) throw new RangeError('SAQR search snapshot exceeds storage limit');
    await fs.chmod(this.file, 0o600);
    const raw = await fs.readFile(this.file, 'utf8');
    let snapshot;
    try { snapshot = JSON.parse(raw); }
    catch { throw new Error('SAQR search snapshot is corrupted'); }
    return validateSnapshot(snapshot);
  }

  async clear() {
    await this.prepare();
    try { await fs.unlink(this.file); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}

module.exports = { PrivateFileStore, validateSnapshot, SNAPSHOT_VERSION };
