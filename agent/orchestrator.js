'use strict';

const { classifyRequest } = require('./decision-engine');

const SPECIALISTS = Object.freeze({
  chat: { id: 'responder', label: 'المجيب', purpose: 'صياغة إجابة مباشرة مرتبطة بالسياق' },
  search: { id: 'researcher', label: 'الباحث', purpose: 'جمع معلومات حديثة ومصادر قابلة للتحقق' },
  analysis: { id: 'analyst', label: 'المحلل', purpose: 'تحليل الأدلة والافتراضات والبدائل' },
  writing: { id: 'writer', label: 'الكاتب', purpose: 'إنتاج نص مكتمل بالنبرة المطلوبة' },
  agent: { id: 'executor', label: 'المنفذ', purpose: 'تنفيذ مهمة متعددة الخطوات بالأدوات المسموحة فقط' },
  coding_agent: { id: 'coding_advisor', label: 'مستشار البرمجة', purpose: 'فحص التغيير البرمجي وتحديد الاختبارات المطلوبة' },
  image_generation: { id: 'image_creator', label: 'مصمم الصور', purpose: 'تحضير طلب إنشاء صورة عبر أداة الصور المتاحة' }
});

function createExecutionPlan(task, history = []) {
  const decision = classifyRequest(task, history);
  const specialists = [];
  if (decision.requiresConfirmation) {
    return Object.freeze({
      ...decision,
      status: 'confirmation_required',
      specialists: [],
      steps: ['توضيح الإجراء المطلوب ومخاطره', 'انتظار موافقة صريحة قبل أي تنفيذ خارجي']
    });
  }

  const primary = decision.intent === 'analysis' ? SPECIALISTS.analysis
    : decision.intent === 'writing' ? SPECIALISTS.writing
    : decision.intent === 'coding_help' ? SPECIALISTS.coding_agent
    : SPECIALISTS[decision.route] || SPECIALISTS.chat;
  specialists.push(primary);

  if (decision.route === 'search') {
    specialists.push(SPECIALISTS.analysis);
    specialists.push({ id: 'verifier', label: 'المدقق', purpose: 'مطابقة الادعاءات مع المصادر وعدم اختلاق المراجع' });
  } else if (decision.route === 'agent') {
    specialists.push(SPECIALISTS.search);
    specialists.push(SPECIALISTS.analysis);
    specialists.push({ id: 'quality_check', label: 'مراجع الجودة', purpose: 'التحقق من اكتمال المخرج وصحة تنسيقه' });
  } else if (decision.intent === 'analysis') {
    specialists.push({ id: 'verifier', label: 'المدقق', purpose: 'فحص الافتراضات والاتساق وحدود الاستنتاج' });
  }

  return Object.freeze({
    ...decision,
    status: 'ready',
    specialists,
    steps: specialists.map(item => item.label + ': ' + item.purpose)
  });
}

function formatExecutionDirective(plan) {
  if (!plan || plan.status === 'confirmation_required') {
    return 'لا تنفّذ أي إجراء خارجي أو حساس قبل موافقة صريحة من المستخدم.';
  }
  return [
    'خطة توزيع المهمة داخل صقر:',
    ...plan.specialists.map((item, index) => (index + 1) + '. ' + item.label + ' — ' + item.purpose),
    'تعاون الأدوار داخلي ضمن الطلب نفسه؛ لا تدّعِ وجود نماذج منفصلة أو تنفيذ متوازٍ فعلي.',
    'تحقق من النتيجة النهائية، واذكر حدود الأدوات والمصادر بوضوح.'
  ].join('\n');
}

module.exports = { createExecutionPlan, formatExecutionDirective, SPECIALISTS };
