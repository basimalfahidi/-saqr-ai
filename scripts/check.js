'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const server = fs.readFileSync('server.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
new vm.Script(server, { filename: 'server.js' });
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1]).filter(source => source.trim());
if (!scripts.length) throw new Error('No inline application script found');
scripts.forEach((source, index) => new vm.Script(source, { filename: 'index.html:inline-' + index }));
for (const route of ['chat', 'liveSearchRoute', 'imageGenerationRoute', 'agentPlan', 'workspaceCreate']) {
  const pattern = new RegExp('async function ' + route + '\\(req, res\\)\\s*\\{\\s*const auth = await requireApiUser\\(req, res\\);\\s*if \\(!auth\\) return;');
  if (!pattern.test(server)) throw new Error('Missing authentication gate: ' + route);
}
if (!html.includes('async function apiAuthHeaders')) throw new Error('Missing Supabase session header helper');
if (!html.includes('const dial=()=>SAUDI')) throw new Error('Saudi dialect policy is missing');
for (const feature of ['saqrStudioTracker', 'saqrStudioTasks', 'saqrStudioNotes', 'saqrStudioFocus', 'saqrStudioCalc', 'saqrStudioWordCount', 'saqrStudioExpenses', 'saqrStudioPassword', 'saqrStudioConvert', 'saqrStudioHijri', 'exportSlides', 'saqrProjects', 'saqrFlashcards', 'saqrDocStudio', 'saqrDataLab', 'saqrWritingHelper']) {
  if (!html.includes('function ' + feature + '(')) throw new Error('Missing SAQR Studio feature: ' + feature);
}
if (!pkg.engines || !pkg.engines.node) throw new Error('Node engine is not declared');
if (!html.includes('استوديو صقر') || !html.includes('تجنّب الصور النمطية')) throw new Error('Missing Studio navigation or Saudi cultural guidance');
console.log('SAQR checks passed: syntax, protected API gates, Saudi guidance, and Studio features.');
