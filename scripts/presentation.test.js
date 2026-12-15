'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

(async () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const start = html.indexOf('function exportSlides(raw){');
  const end = html.indexOf('\\n\\nfunction acts(', start);
  assert(start >= 0 && end > start, 'Presentation export function is missing');
  const source = html.slice(start, end);
  const payload = {
    slides: [{
      title: '<img src=x onerror=alert(1)> خطة صقر',
      bullets: [
        'نقطة آمنة',
        'https://project.supabase.co/storage/v1/object/sign/saqr-workspaces/a/b.docx?token=secret-token'
      ]
    }]
  };
  const context = {
    Blob,
    download: (name, blob) => { context.output = { name, blob }; },
    toast: () => {}
  };
  vm.createContext(context);
  vm.runInContext(source + '; exportSlides(' + JSON.stringify(JSON.stringify(payload)) + ');', context, { timeout: 1000 });
  assert.equal(context.output.name, 'saqr-presentation.html');
  const output = await context.output.blob.text();
  assert.match(output, /&lt;img src=x onerror=alert\(1\)&gt;/, 'slide text must be HTML-escaped');
  assert.match(output, /نقطة آمنة/, 'JSON bullets should render into the presentation');
  assert.doesNotMatch(output, /secret-token|storage\/v1\/object\/sign/, 'signed storage URLs must not appear in presentations');
  assert.match(output, /<section class="slide">/, 'JSON slide objects must become HTML slide sections');
  console.log('SAQR presentation tests passed: JSON slides, HTML escaping and signed URL removal.');
})().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
