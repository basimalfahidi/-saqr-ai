'use strict';
const assert = require('node:assert/strict');
const { WORK_MAX_FILES, WORK_MAX_BYTES, WORK_MAX_FILE_BYTES, WORK_MAX_ARTIFACT_BYTES, validateWorkspaceUpload } = require('./workspace-limits');

assert.equal(WORK_MAX_BYTES, 100 * 1024 * 1024);
assert.equal(WORK_MAX_FILES, 8);
assert.equal(WORK_MAX_FILE_BYTES, 20 * 1024 * 1024);
assert.equal(WORK_MAX_ARTIFACT_BYTES, 2 * 1024 * 1024);
assert.equal(validateWorkspaceUpload({ fileCount: 0, usedBytes: 0, incomingBytes: WORK_MAX_FILE_BYTES }), null);
assert.equal(validateWorkspaceUpload({ fileCount: 0, usedBytes: 0, incomingBytes: WORK_MAX_FILE_BYTES + 1 }), 'file_too_large');
assert.equal(validateWorkspaceUpload({ fileCount: 7, usedBytes: WORK_MAX_BYTES - WORK_MAX_FILE_BYTES, incomingBytes: WORK_MAX_FILE_BYTES }), null);
assert.equal(validateWorkspaceUpload({ fileCount: 0, usedBytes: WORK_MAX_BYTES - 10, incomingBytes: 11 }), 'workspace_quota');
assert.equal(validateWorkspaceUpload({ fileCount: WORK_MAX_FILES, usedBytes: 0, incomingBytes: 1 }), 'file_count');
assert.equal(validateWorkspaceUpload({ fileCount: 0, usedBytes: 0, incomingBytes: 0 }), 'empty');
assert.throws(() => validateWorkspaceUpload({ fileCount: -1, usedBytes: 0, incomingBytes: 1 }), /Invalid workspace quota/);
console.log('SAQR workspace quota tests passed (100 MiB per workspace, 20 MiB per uploaded file).');
