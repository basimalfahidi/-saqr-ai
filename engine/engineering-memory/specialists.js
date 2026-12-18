'use strict';
const ROLES = Object.freeze({
  product_planning: { prefixes: ['docs/'], executable: true, description: 'تحليل المنتج وتفكيك المتطلبات' },
  application_engineering: { prefixes: ['engine/', 'lib/', 'agent/'], executable: true, description: 'هندسة التطبيق والمنطق العام' },
  search_knowledge: { prefixes: ['engine/search/', 'engine/knowledge/', 'engine/crawler/', 'lib/source-relevance.js', 'lib/knowledge-evidence.js'], executable: true, description: 'البحث والمعرفة وجودة الأدلة' },
  ai_evaluation: { prefixes: ['engine/engineering-memory/evaluations/','docs/evaluations/'], executable: true, description: 'تقييم النماذج وجودة الإجابات' },
  security_review: { prefixes: [], executable: false, description: 'مراجعة أمنية فقط؛ لا يعدّل الكود' },
  quality_reliability: { prefixes: ['engine/','lib/','test/','tests/'], executable: true, description: 'الاختبارات والموثوقية' },
  ux_accessibility: { prefixes: ['index.html','styles/','public/'], executable: true, description: 'تجربة الاستخدام وإمكانية الوصول' },
  data_operations: { prefixes: [], executable: false, description: 'مراجعة البيانات والتشغيل فقط؛ لا يعدّل البنية' }
});
const DENIED = /(^|\/)(\.github|supabase|scripts|secrets?)(\/|$)|(^|\/)(\.env[^/]*|package\.json|package-lock\.json|render\.yaml)$/i;
function cleanPath(path) {
  return typeof path === 'string' && path.length <= 300 && !path.startsWith('/') &&
    !path.split('/').includes('..') && /^[a-zA-Z0-9._/-]+$/.test(path) && !DENIED.test(path);
}
function inferRole(task) {
  const text = [task.title, task.problem, task.rationale].filter(x => typeof x === 'string').join(' ').toLowerCase();
  const paths = Array.isArray(task.allowed_paths) ? task.allowed_paths : [];
  if (/security|vulnerab|auth|permission|secret|rls|credential|أمن|صلاحيات|ثغرات/.test(text)) return 'security_review';
  if (/database|migration|billing|quota|retention|data|قاعدة بيانات|ترحيل|فوترة/.test(text)) return 'data_operations';
  if (paths.length && paths.every(p => typeof p === 'string' && p.startsWith('docs/'))) return 'product_planning';
  if (paths.some(p => typeof p === 'string' && (p.startsWith('engine/search/') || p.startsWith('engine/knowledge/') || p.startsWith('engine/crawler/')))) return 'search_knowledge';
  if (/evaluation|benchmark|model|prompt|تقييم|نموذج/.test(text)) return 'ai_evaluation';
  if (/accessibility|interface|design|ux|واجهة|تجربة المستخدم/.test(text)) return 'ux_accessibility';
  if (/test|reliability|regression|اختبار|موثوقية/.test(text)) return 'quality_reliability';
  if (/product|roadmap|requirement|feature|منتج|متطلب|ميزة/.test(text)) return 'product_planning';
  return 'application_engineering';
}
function buildSpecialistAssignment(task) {
  if (!task || typeof task !== 'object' || Array.isArray(task)) throw new TypeError('task is required');
  const role = inferRole(task), spec = ROLES[role];
  const requested = Array.isArray(task.allowed_paths) ? task.allowed_paths.filter(cleanPath) : [];
  const allowedPaths = spec.prefixes.length
    ? requested.filter(path => spec.prefixes.some(prefix => path.startsWith(prefix)))
    : [];
  const risk = ['low','medium','high','critical'].includes(task.risk_level) ? task.risk_level : 'critical';
  const executable = spec.executable && risk === 'low' && allowedPaths.length > 0;
  return Object.freeze({ role, description: spec.description, executable,
    allowed_paths: executable ? [...new Set(allowedPaths)].slice(0, 20) : [],
    review_only: !executable, requires_owner_review: !executable || risk !== 'low',
    limits: Object.freeze({ maxFiles: 8, maxChangedPaths: 20, timeoutMs: 6*60*1000, noMerge: true, noDeploy: true }) });
}
module.exports = { ROLES, inferRole, buildSpecialistAssignment, cleanPath };
