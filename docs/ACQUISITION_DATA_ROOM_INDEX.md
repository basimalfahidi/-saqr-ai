# SAQR AI — فهرس غرفة البيانات

هذه قائمة الملفات المهيأة للفحص الأولي. لا تتضمن مفاتيح API أو بيانات مستخدمين.

## ملف التعريف
- [ملخص المشروع للمستحوذ](SALES_BRIEF.md)
- [خطة جاهزية الاستحواذ](ACQUISITION_READINESS.md)
- [نظرة عامة تقنية](TECHNICAL_OVERVIEW.md)
- [دليل الهوية](BRAND_GUIDELINES.md)

## الملكية والتشغيل
- [سجل الأصول والحقوق](ASSET_AND_RIGHTS_REGISTER.md)
- [قائمة تسليم المشتري](BUYER_HANDOVER_CHECKLIST.md)
- [المشكلات والمخاطر المعروفة](KNOWN_ISSUES.md)

## إعدادات البنية
- `../supabase/saqr-core-schema.sql`
- `../supabase/saqr-daily-usage.sql`
- `../supabase/saqr-workspace-storage.sql`
- `../.github/workflows/quality-gates.yml`
- `../package.json` و`../package-lock.json`

## قواعد مشاركة غرفة البيانات
- ابدأ بالملخص والنسخة التجريبية فقط.
- استخدم حسابًا تجريبيًا وبيانات اصطناعية.
- لا تشارك ملفات البيئة أو مفاتيح API أو JWT أو روابط تخزين موقعة.
- لا تمنح صلاحية كتابة للمستودع قبل تأهيل المشتري.
- لا تنقل بيانات المستخدمين إلا وفق أساس قانوني وموافقة/إشعار مناسبين.
- احتفظ بنسخة ثابتة من commit ورقم الإصدار الذي خضع للفحص.
