'use strict';
const assert = require('node:assert/strict');
const { buildIntelligenceContext, getIntelligenceProfileCount } = require('../agent/intelligence');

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
assert.ok(bounded.split('\n').length <= 5, 'runtime prompt must remain bounded');
console.log('SAQR intelligence tests passed: 10,000 profiles, contextual selection, Saudi style, truthfulness, and bounded prompt size.');
