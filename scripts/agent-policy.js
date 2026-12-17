'use strict';

const SAFE_PREFIXES = [
  'docs/',
  'engine/search/'
];
const SAFE_EXACT_FILES = new Set([
  'lib/source-relevance.js',
  'lib/knowledge-evidence.js',
  'lib/source-relevance.test.js',
  'lib/knowledge-evidence.test.js'
]);

function normalizePath(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError('Changed paths must be non-empty strings.');
  }
  const path = value.replace(/\\/g, '/').replace(/^\.\//, '');
  if (path.startsWith('/') || /^[a-z]:\//i.test(path) ||
      path.split('/').some(part => part === '..' || part === '.' || part === '')) {
    throw new Error('Unsafe changed path: ' + value);
  }
  return path;
}

function classifyChangedPaths(changedPaths) {
  if (!Array.isArray(changedPaths) || changedPaths.length === 0) {
    return { classification: 'deny', eligible: false, reasons: ['No changed paths were supplied.'], paths: [] };
  }

  let paths;
  try {
    paths = [...new Set(changedPaths.map(normalizePath))].sort();
  } catch (error) {
    return { classification: 'human', eligible: false, reasons: [error.message], paths: [] };
  }

  const blocked = paths.filter(path =>
    path.startsWith('.github/') ||
    path.startsWith('agent/') ||
    path.startsWith('scripts/') ||
    path.startsWith('supabase/') ||
    path.startsWith('migrations/') ||
    path.startsWith('engine/storage/') ||
    path.startsWith('engine/crawler/') ||
    path.startsWith('lib/auth/') ||
    path.startsWith('lib/security/') ||
    path.startsWith('lib/provider-') ||
    path.startsWith('lib/quota') ||
    /(^|\/)(?:\.env[^/]*|.*\.pem|.*\.key)$/i.test(path) ||
    /^(?:server\.js|index\.html|package(?:-lock)?\.json|render\.yaml|Dockerfile|Procfile|manifest\.webmanifest|sw\.js)$/.test(path) ||
    /(^|\/)(?:auth|billing|subscription|payment|entitlement|migration|secret|token)(?:[./_-]|$)/i.test(path)
  );

  const unsupported = paths.filter(path =>
    !SAFE_EXACT_FILES.has(path) &&
    !SAFE_PREFIXES.some(prefix => path.startsWith(prefix))
  );

  if (blocked.length || unsupported.length) {
    const reasons = [];
    if (blocked.length) reasons.push('Protected paths changed: ' + blocked.join(', '));
    if (unsupported.length) reasons.push('Paths are outside the automatic-merge allowlist: ' + unsupported.join(', '));
    return { classification: 'human', eligible: false, reasons, paths };
  }

  return {
    classification: 'class-a',
    eligible: true,
    reasons: ['Every changed path is within the narrow automatic-merge allowlist.'],
    paths
  };
}

module.exports = { classifyChangedPaths };
