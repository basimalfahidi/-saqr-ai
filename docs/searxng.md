# تشغيل محرك بحث SearXNG الخاص بصقر

SearXNG برنامج مفتوح المصدر، ولا يفرض رسومًا أو رصيد API لكل عملية بحث. لكنه لا يملك فهرسًا مستقلًا؛ بل يجمع النتائج من محركات خارجية، وقد تتعرض تلك المحركات للتقييد أو الحظر. كما أن تشغيله يحتاج جهازًا أو استضافة متاحة.

## خيار الاستضافة الموصى به: Oracle Cloud Always Free

لخدمة مستقلة تعمل باستمرار دون نوم Render، يمكن استخدام موارد Oracle Cloud Always Free:
- حتى 2 OCPU و12 GB RAM على Ampere A1 ضمن الحدود المجانية المنشورة.
- الموارد المجانية متاحة باستمرار ما دامت ضمن حدود Always Free وشروط الحساب.
- قد لا تتوفر سعة VM في المنطقة المختارة دائمًا.
- التسجيل يتطلب بطاقة ائتمان/خصم للتحقق من الهوية، وقد يظهر حجز تحقق مؤقت. لا تنتقل إلى Pay As You Go ولا تنشئ موارد مدفوعة.

المصادر الرسمية:
- https://www.oracle.com/cloud/free/
- https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm

## ملفات التشغيل

1. أنشئ حساب Oracle Cloud Free Tier بنفسك، وأكمل التحقق. لا ترسل بيانات الدخول أو بيانات البطاقة لأي شخص.
2. أنشئ VM من موارد Always Free فقط، ويفضل Ubuntu ARM64 على Ampere A1.
3. افتح SSH فقط من عنوانك، ولا تفتح منفذ SearXNG للعامة.
4. ثبّت Docker Engine وDocker Compose.
5. أنشئ ملف `.env` بجانب `docker-compose.searxng.yml` وضع فيه قيمة سر عشوائية طويلة:
   `SEARXNG_SECRET=<random-long-secret>`
6. شغّل `docker compose -f docker-compose.searxng.yml up -d`.
7. اختبر محليًا: `curl -X POST http://127.0.0.1:8080/search -d 'q=test&format=json'`. يجب أن تحصل على JSON يحتوي `results`.
8. اربط الخادم بعنوان HTTPS خاص وآمن لمثيلك عبر متغير البيئة `SEARXNG_URL` في Render. استخدم reverse proxy مع TLS ومصادقة/تقييد وصول؛ لا تكشف مثيل SearXNG مباشرة للعامة.

## الأمان والتشغيل

- إعداد Docker الافتراضي يربط المنفذ على localhost فقط؛ لا تفتحه مباشرة على الإنترنت.
- فعّل TLS ومصادقة بين Render ومحرك البحث قبل إضافة `SEARXNG_URL`.
- أبقِ limiter مفعّلًا وValkey شغالًا. لا تحوّل المثيل إلى خدمة عامة مفتوحة.
- لا تضع أسرار SearXNG في الواجهة أو GitHub. خزّنها في متغيرات بيئة الخادم.
- راقب استهلاك Oracle وتأكد أن كل الموارد تحمل وسم Always Free. لا ترفع الحساب إلى خطة مدفوعة.
- لا يوجد بحث لا محدود حرفيًا: استضافة المثيل ومصادر النتائج الخارجية تظل لها حدود وسياسات.

## بديل تجريبي

يمكن تشغيل SearXNG على Render Free Docker Web Service، لكنه ينام بعد 15 دقيقة دون طلبات ويحتاج قرابة دقيقة للاستيقاظ، كما أن مساحة الملفات مؤقتة. لذلك لا أوصي به كمحرك أساسي دائم لصقر.

مرجع API الرسمي: https://docs.searxng.org/dev/search_api.html
