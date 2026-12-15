'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const openMatch = html.match(/function openL\(el\)\{[^}]*\}/);
const mountMatch = html.match(/\(function mountSaqrWorkspace\(\)\s*\{[\s\S]*?\}\)\(\);/);
assert(openMatch, 'openL function is missing');
assert(mountMatch, 'workspace action mount is missing');
assert.doesNotMatch(html, /\$\("menu"\)\.onclick\s*=/, 'menu must not have a second competing click handler');
assert.match(html, /id="menu"[^>]*aria-controls="saqr-sidebar"[^>]*aria-expanded="false"/, 'menu button must expose its controlled sidebar state');
assert.match(html, /body\.saqr-menu-open #saqr-sidebar\{display:flex;transform:translateX\(0\)\}/, 'mobile sidebar open state is missing');
assert.match(html, /body\.saqr-menu-open::before\{[^}]*pointer-events:none/, 'mobile backdrop must let taps pass through to sidebar actions');
assert.match(html, /account:\(\)=>profileSheet\(\)/, 'profile action must check the live session instead of stale authUser state');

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


// Verify that local memories never cross account boundaries.
const isolationMatch = html.match(/let memoryAccountUid=null;\\s*function setMemoryAccount\\(uid\\)\\{[\\s\\S]*?\\n\\}/);
assert(isolationMatch, 'memory account isolation helper is missing');
const memoryStore = { value: '' };
const memoryContext = {
  S: { mem: [{ id: 1, t: 'private memory' }], memOn: false },
  cloudMemoryLoadedFor: 'old-account',
  localStorage: { setItem: (_key, value) => { memoryStore.value = value; } }
};
vm.createContext(memoryContext);
vm.runInContext(isolationMatch[0] + '\\nthis.setMemoryAccount=setMemoryAccount;', memoryContext);
memoryContext.setMemoryAccount('new-account');
assert.equal(memoryContext.S.mem.length, 0, 'switching accounts must clear the previous account memory');
assert.equal(memoryContext.S.memOn, true, 'new account memory setting must start from its own default');
assert.equal(memoryContext.cloudMemoryLoadedFor, null, 'switching accounts must invalidate stale cloud memory state');
assert.equal(JSON.parse(memoryStore.value).mem.length, 0, 'cleared memory must be persisted locally');
memoryContext.S.mem.push({ id: 2, t: 'new account memory' });
memoryContext.setMemoryAccount('new-account');
assert.equal(memoryContext.S.mem.length, 1, 'repeated auth events for the same account must not erase its memory');
memoryContext.setMemoryAccount(null);
assert.equal(memoryContext.S.mem.length, 0, 'signing out must clear account memory from the shared local state');

console.log('SAQR UI smoke tests passed: mobile menu, sidebar actions, and account-isolated memory.');
