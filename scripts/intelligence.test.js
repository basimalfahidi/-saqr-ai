'use strict';
const assert = require('node:assert/strict');
const { buildIntelligenceContext, getIntelligenceProfileCount, shouldAutoSearch } = require('../agent/intelligence');
const { classifyRequest } = require('../agent/decision-engine');
const { createExecutionPlan, formatExecutionDirective } = require('../agent/orchestrator');

assert.equal(getIntelligenceProfileCount(), 10000, 'catalogue must contain exactly 10,000 profiles');
const coding = buildIntelligenceContext([{ role: 'user', content: 'عندي خطأ في server.js وأبي أصلح كود Node.js بدون ما نخرب الوظائف' }]);
assert.match(coding, /بيئة التنفيذ والملفات والاعتماديات/);
assert.match(coding, /تحديد السبب المرجح/);
assert.match(coding, /اللهجة السعودية/);
const followup = buildIntelligenceContext([{ role: 'user', content: 'كمل من آخر خطوة اتفقنا عليها' }]);
assert.match(followup, /استأنف آخر خطوة متفق عليها/);
const research = buildIntelligenceContext([{ role: 'user', content: 'ابحث عن آخر سعر ومصادر حديثة' }]);
assert.match(research, /مصدراً حديثاً/);
const empty = buildIntelligenceContext([]);
assert.match(empty, /واضحاً وصادقاً/);
const bounded = buildIntelligenceContext([{ role: 'user', content: 'حلل المشكلة' }], { maxRules: 99 });
assert.ok(bounded.split('\n').length <= 6, 'runtime prompt must contain at most four rules, a header, and routing guidance');
console.log('SAQR intelligence tests passed: 10,000 profiles, contextual selection, Saudi style, automatic search routing, truthfulness, and bounded prompt size.');

assert.equal(shouldAutoSearch('وش آخر أخبار التقنية اليوم؟'), true, 'current news should trigger automatic search');
assert.equal(shouldAutoSearch('ابحث عن آخر تحديث للمشروع'), true, 'explicit search should trigger automatic search');
assert.equal(shouldAutoSearch('كمل آخر خطوة اتفقنا عليها'), false, 'continuation should not trigger automatic search');
assert.equal(shouldAutoSearch('اكتب لي رسالة شكر'), false, 'ordinary writing should not trigger automatic search');
assert.equal(shouldAutoSearch('وش آخر أخبار التقنية اليوم؟'), true, 'latest news phrasing should trigger search');
assert.equal(shouldAutoSearch('وش آخر تطورات الذكاء الاصطناعي؟'), true, 'latest technology developments should trigger search');
assert.equal(shouldAutoSearch('كم سعر الذهب؟'), true, 'commodity prices are inherently current');
assert.equal(shouldAutoSearch('من فاز في المباراة؟'), true, 'match results are inherently current');
assert.equal(shouldAutoSearch('اكتب لي جدول اليوم'), false, 'ordinary planning with today should not trigger search');
assert.equal(shouldAutoSearch('اكتب لي رسالة عن آخر يوم في العمل'), false, 'writing requests should not trigger search');
assert.equal(shouldAutoSearch('وش رأيك في الذكاء الاصطناعي؟'), false, 'general opinion questions should remain direct');
assert.equal(shouldAutoSearch('وش صار؟', [{ role: 'user', content: 'ابحث في الويب عن آخر أخبار التقنية' }, { role: 'assistant', content: 'نتائج البحث المباشر\\n\\nالمصادر: https://example.com' }]), true, 'short follow-up after a sourced search should trigger refresh');
assert.equal(shouldAutoSearch('وش صار؟', [{ role: 'user', content: 'اكتب لي رسالة شكر' }, { role: 'assistant', content: 'تفضل الرسالة' }]), false, 'short follow-up without recent research should stay in chat');

assert.equal(shouldAutoSearch('اكتب لي جدول اليوم'), false, 'the word today alone should not trigger search');
assert.equal(shouldAutoSearch('كمّل آخر خطوة اتفقنا عليها'), false, 'Arabic follow-up phrasing should not trigger search');


const routedSearch = classifyRequest('وش آخر أخبار التقنية اليوم؟');
assert.equal(routedSearch.route, 'search');
assert.ok(routedSearch.confidence >= 0.8);
assert.equal(classifyRequest('اكتب لي رسالة شكر').route, 'chat');
assert.equal(classifyRequest('اشرح لي كيف يعمل الذكاء الاصطناعي').intent, 'explanation');
assert.equal(classifyRequest('حلل هذه الفكرة').intent, 'analysis');
assert.equal(classifyRequest('اكتب لي تقرير في ملف وورد').route, 'agent');
assert.equal(classifyRequest('أنشئ لي صورة لصقر').route, 'image_generation');
assert.equal(classifyRequest('انشئ صورة لصقر').route, 'image_generation');
assert.equal(classifyRequest('صمم لي صورة لطائر').route, 'image_generation');
assert.equal(classifyRequest('ارسم لي صورة لصقر').route, 'image_generation');
assert.equal(classifyRequest('عدّل ملفات المشروع في GitHub').route, 'coding_agent');
assert.equal(classifyRequest('احذف المشروع').requiresConfirmation, true);
assert.equal(classifyRequest('عندي خطأ في JavaScript').route, 'chat');
assert.equal(classifyRequest('').route, 'chat');
console.log('SAQR decision engine tests passed: conservative routing, intent classification, and confirmation boundaries.');


const researchPlan = createExecutionPlan('ابحث عن آخر تطورات الذكاء الاصطناعي اليوم');
assert.equal(researchPlan.status, 'ready');
assert.deepEqual(researchPlan.specialists.map(item => item.id), ['researcher', 'analyst', 'verifier']);
assert.match(formatExecutionDirective(researchPlan), /الباحث/);

const taskPlan = createExecutionPlan('أنشئ لي تقرير في ملف وورد عن الطاقة الشمسية');
assert.equal(taskPlan.route, 'agent');
assert.ok(taskPlan.specialists.some(item => item.id === 'executor'));
assert.ok(taskPlan.specialists.some(item => item.id === 'quality_check'));

const protectedPlan = createExecutionPlan('احذف المستودع وانشر التغييرات');
assert.equal(protectedPlan.status, 'confirmation_required');
assert.equal(protectedPlan.specialists.length, 0);
assert.match(formatExecutionDirective(protectedPlan), /لا تنفّذ/);

const imagePlan = createExecutionPlan('أنشئ لي صورة لصقر');
assert.equal(imagePlan.route, 'image_generation');
assert.equal(imagePlan.specialists[0].id, 'image_creator');

const chatPlan = createExecutionPlan('هلا صقر كيف حالك');
assert.equal(chatPlan.specialists[0].id, 'responder');

console.log('SAQR orchestration tests passed: specialist selection and confirmation gates.');

const writerPlan = createExecutionPlan('اكتب لي رسالة شكر قصيرة');
assert.equal(writerPlan.specialists[0].id, 'writer');

const analystPlan = createExecutionPlan('حلل هذه الفكرة واذكر المخاطر');
assert.equal(analystPlan.specialists[0].id, 'analyst');
