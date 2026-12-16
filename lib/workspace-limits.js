'use strict';

const WORK_MAX_FILES = 8;
const WORK_MAX_BYTES = 100 * 1024 * 1024;
const WORK_MAX_FILE_BYTES = 20 * 1024 * 1024;
const WORK_MAX_ARTIFACT_BYTES = 2 * 1024 * 1024;

function validateWorkspaceUpload({ fileCount, usedBytes, incomingBytes, maxFileBytes = WORK_MAX_FILE_BYTES } = {}) {
  for (const [name, value] of Object.entries({ fileCount, usedBytes, incomingBytes, maxFileBytes })) {
    if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Invalid workspace quota value: ' + name);
  }
  if (fileCount >= WORK_MAX_FILES) return 'file_count';
  if (incomingBytes === 0) return 'empty';
  if (incomingBytes > maxFileBytes) return 'file_too_large';
  if (usedBytes + incomingBytes > WORK_MAX_BYTES) return 'workspace_quota';
  return null;
}

module.exports = { WORK_MAX_FILES, WORK_MAX_BYTES, WORK_MAX_FILE_BYTES, WORK_MAX_ARTIFACT_BYTES, validateWorkspaceUpload };
