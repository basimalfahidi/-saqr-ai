'use strict';

// عامل خدمة شبكي فقط: لا يخزّن ملفات التطبيق حتى لا يعرض نسخة قديمة بعد النشر.
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});
