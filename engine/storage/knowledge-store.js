'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const MAX_BYTES = 128 * 1024 * 1024;

class KnowledgeFileStore {
  constructor(options = {}) {
    if (!options.directory) throw new TypeError('A private knowledge directory is required');
    this.directory = path.resolve(options.directory);
    this.file = path.join(this.directory, 'saqr-knowledge-v1.json');
    this.maxBytes = Number.isSafeInteger(options.maxBytes) && options.maxBytes > 0
      ? Math.min(options.maxBytes, MAX_BYTES) : MAX_BYTES;
  }

  async prepare() {
    await fs.mkdir(this.directory, { recursive: true, mode: 0o700 });
    await fs.chmod(this.directory, 0o700);
    const stat = await fs.lstat(this.directory);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Knowledge storage must be a real directory');
  }

  validate(snapshot) {
    if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.sources) ||
        !snapshot.index || snapshot.index.version !== 1 || !Array.isArray(snapshot.index.documents)) {
      throw new TypeError('Invalid SAQR knowledge snapshot');
    }
    if (snapshot.sources.length > 100000 || snapshot.index.documents.length > 500000) {
      throw new RangeError('Knowledge snapshot has too many records');
    }
    return snapshot;
  }

  async save(snapshot) {
    this.validate(snapshot);
    await this.prepare();
    const data = Buffer.from(JSON.stringify(snapshot), 'utf8');
    if (data.length > this.maxBytes) throw new RangeError('Knowledge snapshot exceeds storage limit');
    try {
      const stat = await fs.lstat(this.file);
      if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('Knowledge snapshot path is not a regular file');
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const temporary = path.join(this.directory, '.knowledge-' + process.pid + '-' + Date.now() + '.tmp');
    let handle;
    try {
      handle = await fs.open(temporary, 'wx', 0o600);
      await handle.writeFile(data);
      await handle.sync();
      await handle.close();
      handle = null;
      await fs.rename(temporary, this.file);
      await fs.chmod(this.file, 0o600);
      try { const dir = await fs.open(this.directory, 'r'); await dir.sync(); await dir.close(); } catch {}
    } finally {
      if (handle) await handle.close().catch(() => {});
      await fs.unlink(temporary).catch(() => {});
    }
    return { bytes: data.length, sources: snapshot.sources.length, chunks: snapshot.index.documents.length };
  }

  async load() {
    await this.prepare();
    let stat;
    try { stat = await fs.lstat(this.file); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('Knowledge snapshot path is not a regular file');
    if (stat.size > this.maxBytes) throw new RangeError('Knowledge snapshot exceeds storage limit');
    await fs.chmod(this.file, 0o600);
    let snapshot;
    try { snapshot = JSON.parse(await fs.readFile(this.file, 'utf8')); }
    catch { throw new Error('Knowledge snapshot is corrupted'); }
    return this.validate(snapshot);
  }
}

module.exports = { KnowledgeFileStore };
