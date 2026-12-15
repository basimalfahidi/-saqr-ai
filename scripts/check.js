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

const wordStart = html.indexOf('function exportChatWord(h){');
const wordEnd = html.indexOf('\nfunction exportChatPdf', wordStart);
if (wordStart < 0 || wordEnd < 0) throw new Error('Word export function is missing or incomplete');
const wordExport = html.slice(wordStart, wordEnd);
if (wordExport.includes('<script') || wordExport.includes('</script>')) throw new Error('Word export must not embed scripts in the main application');
if (!wordExport.includes("'+body+'</body></html>'")) throw new Error('Word export HTML is not closed correctly');
if (html.includes('SAQR 3.0 — complete workspace shell')) throw new Error('Conflicting experimental desktop shell CSS must not return');
for (const route of ['chat', 'liveSearchRoute', 'imageGenerationRoute', 'agentPlan', 'workspaceCreate']) {
  const pattern = new RegExp('async function ' + route + '\\(req, res\\)\\s*\\{\\s*const auth = await requireApiUser\\(req, res\\);\\s*if \\(!auth\\) return;');
  if (!pattern.test(server)) throw new Error('Missing authentication gate: ' + route);
}
if (!html.includes('search.addEventListener')) throw new Error('Missing Studio tool search filter');
const studioStart = html.indexOf('function toolsSheet(){');
const studioEnd = html.indexOf('function ', studioStart + 20);
const studioSource = html.slice(studioStart, studioEnd > studioStart ? studioEnd : html.length);
const toolBlock = studioSource.match(/const tools=\[([\s\S]*?)\n \];/);
const toolEntries = toolBlock ? [...toolBlock[1].matchAll(/^  \["/gm)] : [];
if (toolEntries.length !== 15) throw new Error('Expected exactly 15 essential SAQR tools, found ' + toolEntries.length);
if (!studioSource.includes('المحادثة هي الأساس') || !studioSource.includes('اسأل صقر مباشرة')) throw new Error('Direct general chat guidance is missing');
if (!html.includes('function saqrStudioRunCommand')) throw new Error('Missing Studio command dispatcher');
if (!html.includes('async function liveSearch(queryText)')) throw new Error('Live search cannot accept a Studio command');
if (!html.includes('async function apiAuthHeaders')) throw new Error('Missing Supabase session header helper');
if (!html.includes('const dial=()=>SAUDI')) throw new Error('Saudi dialect policy is missing');
for (const feature of ['saqrStudioTracker', 'saqrStudioTasks', 'saqrStudioNotes', 'saqrStudioFocus', 'saqrStudioCalc', 'saqrStudioWordCount', 'saqrStudioExpenses', 'saqrStudioPassword', 'saqrStudioConvert', 'saqrStudioHijri', 'exportSlides', 'saqrProjects', 'saqrFlashcards', 'saqrDocStudio', 'saqrDataLab', 'saqrWritingHelper']) {
  if (!html.includes('function ' + feature + '(')) throw new Error('Missing SAQR Studio feature: ' + feature);
}
if ((html.match(/function toolsSheet\s*\(/g) || []).length !== 1) throw new Error('Expected exactly one active toolsSheet declaration');
const usedVars = [...html.matchAll(/var\(--([a-zA-Z0-9_-]+)\)/g)].map(x => x[1]);
const declaredVars = new Set([...html.matchAll(/--([a-zA-Z0-9_-]+)\s*:/g)].map(x => x[1]));
for (const name of new Set(usedVars)) if (!declaredVars.has(name)) throw new Error('Undefined CSS variable: --' + name);
if (!server.includes('Content-Type, Authorization, X-Workspace-Token')) throw new Error('CORS does not allow authenticated browser requests');
if (!server.includes('RENDER_GIT_COMMIT')) throw new Error('Missing deployed build commit diagnostics');
if (!server.includes("'cache-control': 'no-store'")) throw new Error('Static assets may remain cached after deployment');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
for (const icon of manifest.icons || []) {
  const iconPath = icon.src.startsWith('./') ? icon.src.slice(2) : icon.src;
  if (!fs.existsSync(iconPath)) throw new Error('Missing PWA icon asset: ' + iconPath);
}
if (!fs.existsSync('icon.svg')) throw new Error('Missing original SAQR logo asset');
if (!pkg.engines || !pkg.engines.node) throw new Error('Node engine is not declared');
if (!html.includes('أدوات صقر') || !html.includes('const dial=')) throw new Error('Missing unified Tools navigation or Saudi dialect guidance');
for (const designToken of ['SAQR 3.0 — visual refinement', '100dvh', 'env(safe-area-inset-top', 'env(safe-area-inset-bottom', 'prefers-reduced-motion:reduce', 'fonts.googleapis.com']) {
  if (!html.includes(designToken)) throw new Error('Missing SAQR 3.0 interface refinement: ' + designToken);
}
if (!html.includes('--bg:#fff') || !html.includes('--tx:#0a0a0a') || !html.includes(':root[data-theme="dark"]')) throw new Error('SAQR monochrome light/dark identity was changed');
if (!html.includes('home-prompts') || !html.includes('اكتب وصغ') || !html.includes('اشرح لي فكرة') || !html.includes('ساعدني أقرر')) throw new Error('Missing conversation-first home shortcuts');
if (html.includes('const CARDS=[') || html.includes('className="cards"')) throw new Error('Specialized tools must not be duplicated on the home screen');
if (!html.includes('mkRow("compass","أدوات صقر",via(discover))')) throw new Error('The single Tools entry is missing from the side menu');
if (!html.includes('function toolsSheet(){') || !html.includes('const tools=[')) throw new Error('The unified Tools collection is missing');


console.log('SAQR checks passed: syntax, protected API gates, Saudi guidance, unique Studio menu, CSS variables, CORS, and Studio features.');
