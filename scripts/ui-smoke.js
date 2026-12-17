'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const srv = fs.readFileSync('server.js', 'utf8');
const openMatch = html.match(/function openL\(el\)\{[^}]*\}/);
const mountMatch = html.match(/\(function mountSaqrWorkspace\(\)\s*\{[\s\S]*?\}\)\(\);/);
assert(openMatch, 'openL function is missing');
assert(mountMatch, 'workspace action mount is missing');
assert.doesNotMatch(html, /\$\("menu"\)\.onclick\s*=/, 'menu must not have a second competing click handler');
assert.match(html, /id="menu"[^>]*aria-controls="saqr-sidebar"[^>]*aria-expanded="false"/, 'menu button must expose its controlled sidebar state');
assert.match(html, /body\.saqr-menu-open #saqr-sidebar\{display:flex;transform:translateX\(0\)\}/, 'mobile sidebar open state is missing');
assert.match(html, /body\.saqr-menu-open::before\{[^}]*pointer-events:none/, 'mobile backdrop must let taps pass through to sidebar actions');
assert.match(html, /account:\(\)=>profileSheet\(\)/, 'profile action must check the live session instead of stale authUser state');

assert.doesNotMatch(html, /\.onclick\s*=/, 'internal click handlers must use addEventListener');

assert.ok(html.includes('async function saveMemoryAutomatically(value)'), 'memory should be saved automatically without a confirmation card');
assert.ok(html.includes('if(final&&memorySuggestion)await saveMemoryAutomatically(memorySuggestion)'), 'successful replies should await automatic memory saving');
assert.doesNotMatch(html, /function showMemorySuggestion\\(value\\)/, 'memory saving must not require a suggestion card');
assert.ok(html.includes('اسم مشروعي') && html.includes('مشروعي (?:هو|اسمه)'), 'stable project facts should qualify for automatic memory');
assert.match(html, /صقر يحفظ تلقائياً المعلومات المهمة/, 'settings should explain automatic memory behavior');

const memoryStart = html.indexOf('function memorySuggestionCandidate(value){');
const memoryEnd = html.indexOf('\nasync function saveMemoryAutomatically', memoryStart);
assert(memoryStart >= 0 && memoryEnd > memoryStart, 'automatic memory candidate extractor is missing');
const memoryCandidate = vm.runInNewContext(html.slice(memoryStart, memoryEnd) + '; memorySuggestionCandidate');
assert.equal(memoryCandidate('أفضل أن تكون إجاباتك مختصرة وواضحة'), 'أفضل أن تكون إجاباتك مختصرة وواضحة', 'durable response preferences should be learned');
assert.equal(memoryCandidate('أفضل أسلوب لي هو الإجابات المختصرة'), 'أفضل أسلوب لي هو الإجابات المختصرة', 'personal style preferences should be learned');
assert.equal(memoryCandidate('أعمل على مشروع صقر وأطوره باستمرار'), 'أعمل على مشروع صقر وأطوره باستمرار', 'stable project facts should be learned');
assert.equal(memoryCandidate('أفضل مطعم في الرياض؟'), '', 'temporary recommendations should not be saved as personal memory');
assert.equal(memoryCandidate('أفضل أن تحفظ كلمة المرور الخاصة بي'), '', 'sensitive credentials must never be saved');
assert.equal(memoryCandidate('وش اسمي؟'), '', 'questions about personal facts must not be stored as facts');
assert.equal(memoryCandidate('أفضل أن تكون الإجابات مختصرة ' + 'ومفصلة '.repeat(50)), '', 'memory candidates over 300 characters must be rejected');

const actions = ['new', 'history', 'tools', 'saved', 'settings', 'account', 'about'];
const calls = Object.create(null);
const listeners = Object.create(null);
const buttons = actions.map(action => ({
  getAttribute: name => name === 'data-saqr-action' ? action : null,
  addEventListener: (name, fn) => { listeners[action + ':' + name] = fn; }
}));
const classes = new Set();
const overlay = {
  hidden: true,
  offsetWidth: 320,
  classList: {
    add: name => classes.add(name),
    remove: name => classes.delete(name),
    contains: name => classes.has(name)
  }
};
const menuListeners = Object.create(null);
const menuAttrs = Object.create(null);
const menu = {
  setAttribute: (name, value) => { menuAttrs[name] = value; },
  addEventListener: (name, fn) => { menuListeners[name] = fn; },
  contains: target => target === menu
};
const sidebar = { contains: target => !!(target && target.inSidebar) };
const documentListeners = Object.create(null);
const bodyClasses = new Set();
const context = {
  document: {
    body: { classList: {
      add: name => bodyClasses.add(name),
      remove: name => bodyClasses.delete(name),
      toggle: name => {
        if (bodyClasses.has(name)) { bodyClasses.delete(name); return false; }
        bodyClasses.add(name); return true;
      },
      contains: name => bodyClasses.has(name)
    }},
    getElementById: id => id === 'menu' ? menu : id === 'saqr-sidebar' ? sidebar : null,
    querySelectorAll: selector => selector === '[data-saqr-action]' ? buttons : [],
    addEventListener: (name, fn) => { documentListeners[name] = fn; }
  },
  newChat: () => { calls.new = (calls.new || 0) + 1; },
  drawer: () => { calls.history = (calls.history || 0) + 1; },
  toolsSheet: () => { calls.tools = (calls.tools || 0) + 1; },
  favs: () => { calls.saved = (calls.saved || 0) + 1; },
  settings: () => { calls.settings = (calls.settings || 0) + 1; context.openL(overlay); },
  profileSheet: () => { calls.profile = (calls.profile || 0) + 1; },
  loginSheet: () => { calls.login = (calls.login || 0) + 1; },
  about: () => { calls.about = (calls.about || 0) + 1; },
  authUser: null,
  ic: () => ''
};
vm.createContext(context);
vm.runInContext(openMatch[0] + '\n' + mountMatch[0], context, { timeout: 1000 });

assert.equal(menuAttrs['aria-expanded'], 'false', 'mobile menu must start closed');
menuListeners.click();
assert.equal(bodyClasses.has('saqr-menu-open'), true, 'menu button did not open the mobile sidebar');
assert.equal(menuAttrs['aria-expanded'], 'true', 'menu aria-expanded did not update when opened');
menuListeners.click();
assert.equal(bodyClasses.has('saqr-menu-open'), false, 'menu button did not close the mobile sidebar');
assert.equal(menuAttrs['aria-expanded'], 'false', 'menu aria-expanded did not update when closed');

menuListeners.click();
documentListeners.click({target:{inSidebar:true}});
assert.equal(bodyClasses.has('saqr-menu-open'), true, 'clicking inside the sidebar must keep it open');
documentListeners.click({target:{outside:true}});
assert.equal(bodyClasses.has('saqr-menu-open'), false, 'clicking outside the sidebar must close it');
assert.equal(menuAttrs['aria-expanded'], 'false', 'outside click did not reset aria-expanded');
menuListeners.click();
documentListeners.keydown({key:'Escape'});
assert.equal(bodyClasses.has('saqr-menu-open'), false, 'Escape did not close the mobile sidebar');
assert.equal(menuAttrs['aria-expanded'], 'false', 'Escape did not reset aria-expanded');
menuListeners.click();
listeners['settings:click']();
assert.equal(bodyClasses.has('saqr-menu-open'), false, 'selecting a sidebar action did not close the mobile menu');
assert.equal(calls.settings, 1, 'settings button did not call settings()');
assert.equal(overlay.hidden, false, 'settings overlay remained hidden');
assert.equal(classes.has('open'), true, 'settings overlay did not receive open class');

for (const action of actions.filter(action => action !== 'settings')) {
  listeners[action + ':click']();
  const expected = action === 'account' ? 'profile' : action;
  assert.equal(calls[expected], 1, action + ' button did not dispatch');
}

const routerStart = html.indexOf('function detectAutonomousIntent(value){');
const routerEnd = html.indexOf('\nfunction go(', routerStart);
assert(routerStart >= 0 && routerEnd > routerStart, 'natural-language tool router is missing');
const detectIntent = (value, history=[]) => vm.runInNewContext(html.slice(routerStart, routerEnd) + '; detectAutonomousIntent', {S:{hist:history}})(value);
const imageIntent = detectIntent('يا صقر صمم لي شعار احترافي');
assert.equal(imageIntent.type, 'image', 'image requests should route automatically');
assert.equal(detectIntent('أضف سماء جبلية للصورة',[{role:'assistant',imageId:'img-test'}]).type, 'image_edit', 'image edit requests should route to the previous image');
assert.equal(detectIntent('غيّر خلفية الصورة إلى جبال',[{role:'assistant',imageId:'img-test'}]).type, 'image_edit', 'image edits that mention image or background should use the previous image');
assert(html.includes('function renderGeneratedImage(col,id,mime){'), 'generated images should render inline in chat history');
assert.match(html, /requestBody.reference_image=reference_image/, 'image edits should send the previous image as a reference');
assert.match(srv, /Edit the provided reference image according to the requested changes/, 'server should send reference images to Gemini for editing');
assert(html.includes('indexedDB.open("saqr-generated-images",1)'), 'generated images should persist outside localStorage');
assert.equal(detectIntent('ابحث لي عن آخر أخبار الذكاء الاصطناعي').type, 'search', 'explicit web searches should route automatically');
assert.equal(detectIntent('حلل الصورة واشرح لي محتواها'), null, 'image analysis must not be mistaken for image generation');
assert.equal(detectIntent('اشرح لي كيف أبحث عن وظيفة'), null, 'general advice about searching must stay in chat');
assert.equal(detectIntent('أضف لي مهمة مراجعة مشروع صقر').type, 'task', 'task requests should be recognized for direct saving');
assert.equal(detectIntent('ذكرني أراجع مشروع صقر').type, 'task', 'natural reminder phrasing should be saved as a task');
assert.equal(detectIntent('لا تنسى أرسل السيرة الذاتية').text, 'أرسل السيرة الذاتية', 'natural task phrasing should preserve the task text');
assert.equal(detectIntent('احفظ ملاحظة: اجتماع | مراجعة خطة المشروع').type, 'note', 'note requests should be recognized for direct saving');

const mdStart = html.indexOf('function md(s){');
const mdEnd = html.indexOf('\nconst ctls', mdStart);
assert(mdStart >= 0 && mdEnd > mdStart, 'Markdown renderer is missing');
const mdContext = { URL, esc: value => String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) };
vm.createContext(mdContext);
vm.runInContext(html.slice(mdStart, mdEnd) + '; globalThis.__md = md;', mdContext, { timeout: 1000 });
const safeLink = mdContext.__md('[مصدر](https://example.com/path)');
assert.ok(safeLink.includes('href="https://example.com/path"'), 'HTTPS markdown links should render');
assert.doesNotMatch(mdContext.__md('[خطر](javascript:alert(1))'), /href=/i, 'javascript: URLs must never become links');
assert.doesNotMatch(mdContext.__md('[خطر](data:text/html,boom)'), /href=/i, 'data: URLs must never become links');

assert.match(html, /if\(j\.engine_x\)engineX=j\.engine_x;/, 'SSE chat parser must retain ENGINE X execution metadata');
assert.match(html, /return\{text:j\.text,streamed:false,engine_x:j\.engine_x\|\|null\};/, 'non-stream chat responses must return ENGINE X metadata');
assert.match(html, /return\{text:full,streamed:true,engine_x:engineX\};/, 'stream chat responses must return ENGINE X metadata');
assert.match(html, /engineXNote\(o\.col,m\.engine_x\)/, 'chat history must display verified ENGINE X execution metadata');
assert.match(html, /engine_x:r\.engine_x\|\|null/, 'assistant messages must persist ENGINE X execution metadata');

console.log('SAQR UI smoke tests passed: mobile menu opens/closes; settings opens overlay; all seven sidebar actions dispatch.');
