'use strict';

function safeText(value, max = 240) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function safePaths(paths) {
  if (!Array.isArray(paths)) return [];
  return paths.filter(path => typeof path === 'string' && path.length <= 300 &&
    !path.startsWith('/') && !path.split('/').includes('..') &&
    /^[a-zA-Z0-9._/-]+$/.test(path)).slice(0, 20);
}

function safeTestOutcomes(evidence) {
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) return {};
  const output = {};
  for (const [key, value] of Object.entries(evidence).slice(0, 20)) {
    const name = safeText(key, 40).replace(/[^a-zA-Z0-9_-]/g, '_');
    if (!name) continue;
    if (value === true) output[name] = 'passed';
    else if (value === false) output[name] = 'failed';
    else if (typeof value === 'string' && /^(passed|success|failed|failure|pending|not_run|skipped)$/i.test(value.trim())) output[name] = value.trim().toLowerCase();
    else output[name] = 'reported';
  }
  return output;
}

function buildCycleLearningProposal({ task, cycleId, outcome, changedPaths = [], testEvidence = {}, failureCode = null } = {}) {
  if (!task || typeof task !== 'object' || typeof cycleId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cycleId)) return null;
  if (!['proposed_pr', 'ready', 'blocked', 'failed'].includes(outcome)) return null;

  const title = safeText(task.title, 180) || 'مهمة هندسية';
  const paths = safePaths(changedPaths);
  const tests = safeTestOutcomes(testEvidence);
  const failed = outcome === 'failed' || outcome === 'blocked';
  const kind = failed ? 'failed_approach' : 'lesson';
  const subject = safeText((failed ? 'درس من تعثر دورة: ' : 'درس من دورة: ') + title, 240);
  const lines = [
    'نتيجة دورة هندسية مسجلة للمراجعة، وليست حقيقة معتمدة.',
    'المهمة: ' + title,
    'النتيجة: ' + outcome,
    'المسارات المتأثرة: ' + (paths.length ? paths.join(', ') : 'لا توجد مسارات مؤكدة'),
    'نتائج التحقق: ' + (Object.keys(tests).length ? JSON.stringify(tests) : 'لا يوجد دليل اختبارات مسجل')
  ];
  if (failed && typeof failureCode === 'string' && /^[a-z0-9_:-]{1,120}$/i.test(failureCode)) {
    lines.push('رمز التعثر: ' + failureCode);
  }
  lines.push('يجب مراجعة هذه الملاحظة وربطها بنتائج CI قبل قبولها في الذاكرة الدائمة.');
  return {
    kind, subject, content: lines.join('\n'), sourceCycleId: cycleId,
    confidence: failed ? 0.35 : 0.45,
    tags: ['cycle_outcome', 'pending_review', outcome]
  };
}

module.exports = { buildCycleLearningProposal, safePaths, safeTestOutcomes };
