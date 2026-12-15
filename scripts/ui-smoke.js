'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const openMatch = html.match(/function openL\(el\)\{[^}]*\}/);
const mountMatch = html.match(/\(function mountSaqrWorkspace\(\)\s*\{[\s\S]*?\}\)\(\);/);
assert(openMatch, 'openL function is missing');
assert(mountMatch, 'workspace action mount is missing');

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
const menu = {
  setAttribute() {},
  addEventListener: (name, fn) => { menuListeners[name] = fn; }
};
const bodyClasses = new Set();
const context = {
  document: {
    body: { classList: {
      remove: name => bodyClasses.delete(name),
      contains: name => bodyClasses.has(name)
    }},
    getElementById: id => id === 'menu' ? menu : null,
    querySelectorAll: selector => selector === '[data-saqr-action]' ? buttons : [],
    addEventListener() {}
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

for (const action of actions) {
  listeners[action + ':click']();
  if (action === 'settings') {
    assert.equal(calls.settings, 1, 'settings button did not call settings()');
    assert.equal(overlay.hidden, false, 'settings overlay remained hidden');
    assert.equal(classes.has('open'), true, 'settings overlay did not receive open class');
  } else {
    const expected = action === 'account' ? 'login' : action;
    assert.equal(calls[expected], 1, action + ' button did not dispatch');
  }
}

console.log('SAQR UI smoke tests passed: all seven sidebar actions dispatch; settings overlay becomes visible immediately.');
