'use strict';

function getBearerToken(header) {
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return '';
  const token = header.slice(7).trim();
  return token && token.length <= 8192 ? token : '';
}

async function verifySupabaseBearer(header, { url, anonKey, fetchImpl = fetch } = {}) {
  if (!url || !anonKey) return { error: 'تسجيل الدخول غير مهيأ على الخادم', status: 503 };
  const token = getBearerToken(header);
  if (!token) return { error: 'يلزم تسجيل الدخول', status: 401 };
  try {
    const response = await fetchImpl(url.replace(/\/+$/, '') + '/auth/v1/user', {
      headers: { apikey: anonKey, authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return { error: 'جلسة الدخول غير صالحة أو منتهية', status: 401 };
    const user = await response.json();
    if (!user || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(user.id || '')) {
      return { error: 'تعذر التحقق من الحساب', status: 401 };
    }
    return { user, token };
  } catch {
    return { error: 'تعذر الاتصال بخدمة الحسابات', status: 502 };
  }
}

module.exports = { getBearerToken, verifySupabaseBearer };
