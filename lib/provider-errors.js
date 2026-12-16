'use strict';

function toPublicProviderError(error, provider) {
  const status = Number(error && error.status);
  const name = String(error && error.name || '');
  const code = String(error && error.code || '');

  if (name === 'TimeoutError' || name === 'AbortError' || code === 'ETIMEDOUT') {
    return { status: 504, message: 'تأخر رد مزوّد الذكاء الاصطناعي وانتهت مهلة الاتصال. جرّب مرة ثانية.' };
  }
  if (status === 429) {
    if (provider === 'claude') return { status: 429, message: 'وصل Claude إلى حد الاستخدام أو الطلبات مؤقتاً. جرّب بعد قليل.' };
    return { status: 429, message: 'وصل Gemini إلى حد الاستخدام أو الطلبات مؤقتاً. جرّب بعد قليل.' };
  }
  if (status === 401 || status === 403) {
    return { status: 503, message: 'تعذّر على صقر الاتصال بمزوّد الذكاء الاصطناعي بسبب إعداد أو صلاحية. راجع إعدادات الخدمة.' };
  }
  if (status >= 500 || !status) {
    return { status: 503, message: 'مزوّد الذكاء الاصطناعي غير متاح مؤقتاً. حاول مرة أخرى بعد قليل.' };
  }
  return { status: 502, message: 'تعذّر على مزوّد الذكاء الاصطناعي معالجة الطلب. جرّب صياغة أخرى.' };
}

module.exports = { toPublicProviderError };
