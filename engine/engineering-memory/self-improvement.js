'use strict';
const CAPABILITIES = Object.freeze([
  'arabic_quality','search_relevance','evidence_grounding','citation_integrity',
  'latency_reliability','accessibility','security_regressions','cost_efficiency'
]);
function buildCapabilityInventory({ verified = {}, baselines = {} } = {}) {
  if (!verified || typeof verified !== 'object' || Array.isArray(verified) ||
      !baselines || typeof baselines !== 'object' || Array.isArray(baselines)) throw new TypeError('verified capabilities and baselines must be objects');
  return CAPABILITIES.map(key => {
    const score = baselines[key];
    const validScore = typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100;
    return Object.freeze({ capability:key, verified:verified[key] === true,
      baseline:validScore ? score : null, status:verified[key] === true && validScore ? 'measured' : 'gap',
      evidence_required:verified[key] !== true || !validScore });
  });
}
function buildImprovementProposals(inventory, { maxProposals = 8 } = {}) {
  if (!Array.isArray(inventory) || !Number.isInteger(maxProposals) || maxProposals < 1 || maxProposals > 20) throw new TypeError('invalid capability inventory');
  return inventory.filter(item => item && CAPABILITIES.includes(item.capability) && item.evidence_required === true)
    .slice(0,maxProposals).map(item => Object.freeze({
      fingerprint:'saqr-capability-'+item.capability,
      title:'قياس وتحسين '+item.capability.replace(/_/g,' '),
      status:'proposed', risk_level:'unclassified', auto_executable:false,
      hypothesis:'إضافة تقييم قابل للتكرار ستكشف فجوة قابلة للقياس وتحسن جودة هذه القدرة دون خفض بوابات الأمان.',
      baseline:item.baseline,
      target:'تحديد هدف رقمي بعد جمع خط أساس موثوق؛ لا يفترض النظام قيمة غير مقاسة.',
      acceptance_criteria:['إرفاق مجموعة تقييم قابلة لإعادة التشغيل.','تسجيل خط أساس رقمي ومصدره.','إظهار عدم التراجع عن اختبارات الأمان والجودة.']
    }));
}
module.exports = { CAPABILITIES, buildCapabilityInventory, buildImprovementProposals };
