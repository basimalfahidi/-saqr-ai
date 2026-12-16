'use strict';

// SAQR Decision Engine v1
// Conservative routing: uncertain requests stay in chat; actions require explicit intent.
function normalize(value) {
  return String(value || '').toLowerCase().normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[\u0640]/g, '').trim();
}

function recentResearch(history) {
  const recent = (Array.isArray(history) ? history.slice(-6) : [])
    .map(message => message && typeof message.content === 'string' ? message.content : '')
    .join(' ').slice(-9000);
  return /نتائج البحث المباشر|بحث في الانترنت عن|ابحث في الويب عن|المصادر:/.test(recent) || /https?:\/\//i.test(recent);
}

function classifyRequest(value, history = []) {
  const text = normalize(value);
  const result = (route, intent, confidence, reason, requiresConfirmation = false) =>
    Object.freeze({ route, intent, confidence, reason, requiresConfirmation });

  if (!text) return result('chat', 'empty', 1, 'empty_input');

  // Destructive or external actions are never silently executed by this router.
  if (/(احذف|امسح|انشر|ادمج|ادفع|اشتري|اشتر|ارسل|أرسل|حوّل مبلغ|غير اعدادات|غيّر اعدادات)/.test(text)) {
    return result('agent', 'external_or_sensitive_action', 0.96, 'explicit_action_needs_confirmation', true);
  }

  if (/(?:ولد|انشئ|أنشئ|صمم|ارسم|سوي|سو)\s*(?:لي\s*)?(?:صوره|صورة|صوره|رسم|تصميم)|(?:انشاء|إنشاء)\s*(?:صوره|صورة)|generate\s+(?:an?\s+)?image/.test(text)) {
    return result('image_generation', 'create_image', 0.97, 'explicit_image_request');
  }

  if (/(?:عدل|عدّل|اصلح|أصلح|نفذ|نفّذ|برمج|غيّر|غير)\s.{0,70}(?:github|المستودع|الريبو|ملفات المشروع|ملف المشروع|الكود|الكود البرمجي)/.test(text) ||
      /(?:افتح|راجع|طور|طوّر)\s+(?:مشروع|مستودع)\s+صقر/.test(text)) {
    return result('coding_agent', 'repository_change', 0.94, 'explicit_repository_work', true);
  }

  const explicitSearch = /(ابحث|بحث في الانترنت|بحث مباشر|دور لي|دور عن|فتش|تحقق من|تاكد من|قارن لي|هات مصادر|مصادر حديثه)/.test(text);
  const fresh = /(اخر|احدث|جديد|حديث|حالي|مستجد|اليوم|الان|حاليا|هذا الاسبوع|هذا الشهر)/.test(text);
  const volatile = /(خبر|اخبار|تطور|سعر|اسعار|تكلفه|طقس|مباراه|مباريات|نتيجه|نتائج|اسهم|بورصه|صرف|دولار|ذهب|نفط|اصدار|تحديث|قرار|انتخابات|وزير|وزاره|تقنيه|ذكاء اصطناعي)/.test(text);
  const inherentlyCurrent = /(كم سعر|سعر الذهب|سعر النفط|سعر الصرف|الطقس|حاله الطقس|من فاز|نتيجه المباراه|نتائج المباريات)/.test(text);
  const followUp = /^(?:طيب[، ]*)?(?:وش صار|وش الجديد|وش اخر|هل فيه جديد|عطني تحديث|حدثني|والحين|والان|فيه تحديث|كمل البحث|تابع البحث|وش المستجدات)/.test(text);
  if (explicitSearch || inherentlyCurrent || (fresh && volatile) || (followUp && recentResearch(history))) {
    return result('search', 'web_research', explicitSearch ? 0.99 : 0.88, explicitSearch ? 'explicit_search_request' : 'time_sensitive_or_research_followup');
  }

  if (/(?:انشئ|أنشئ|سو|سوي|جهز|جهّز|احفظ|صدر|صدّر|اكتب|اعمل).{0,80}(?:ملف|وورد|اكسل|اكسل|بوربوينت|عرض تقديمي|تقرير|جدول بيانات)/.test(text) ||
      /(?:نفذ|نفّذ|رتب|خطط|خطّط)\s+(?:لي\s*)?(?:المهمة|الخطوات|المشروع|هذا الطلب)/.test(text)) {
    return result('agent', 'multi_step_task', 0.9, 'explicit_task_or_artifact_request');
  }

  if (/(اشرح|وضح|فهمني|علمني|ما معنى|وش معنى)/.test(text)) return result('chat', 'explanation', 0.88, 'explanation_request');
  if (/(حلل|حلّل|تحليل|قيم|قيّم|استنتج|ادرس|دراسة جدوى)/.test(text)) return result('chat', 'analysis', 0.84, 'analysis_request');
  if (/(اكتب لي|صغ لي|اكتب|ترجم|لخص|لخّص|اختصر)/.test(text)) return result('chat', 'writing', 0.86, 'writing_request');
  if (/(كود|برمجة|برمج|javascript|python|node|خطا|خطأ|server\.js|api)/.test(text)) return result('chat', 'coding_help', 0.8, 'coding_question_not_repository_action');

  return result('chat', 'conversation', 0.65, 'default_safe_chat');
}

module.exports = { classifyRequest, normalize };
