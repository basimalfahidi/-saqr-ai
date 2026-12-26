'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const providerRouting = require('../lib/provider-routing');
const providerErrors = require('../lib/provider-errors');
if (typeof providerErrors.toPublicProviderError !== 'function') throw new Error('Provider error module export is incomplete');
new vm.Script(fs.readFileSync('lib/provider-errors.js', 'utf8'), { filename: 'lib/provider-errors.js' });
new vm.Script(fs.readFileSync('scripts/provider-errors.test.js', 'utf8'), { filename: 'scripts/provider-errors.test.js' });
if (typeof providerRouting.createProviderRegistry !== 'function' || typeof providerRouting.selectProvider !== 'function') throw new Error('Provider routing module exports are incomplete');
new vm.Script(fs.readFileSync('lib/provider-routing.js', 'utf8'), { filename: 'lib/provider-routing.js' });
new vm.Script(fs.readFileSync('scripts/provider-routing.test.js', 'utf8'), { filename: 'scripts/provider-routing.test.js' });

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
for (const route of ['chat', 'liveSearchRoute', 'imageGenerationRoute', 'agentPlan', 'agentRun', 'workspaceCreate', 'engineeringMemoryPlanRoute']) {
  const pattern = new RegExp('async function ' + route + '\\(req, res\\)\\s*\\{\\s*const auth = await requireApiUser\\(req, res\\);\\s*if \\(!auth\\) return;');
  if (!pattern.test(server)) throw new Error('Missing authentication gate: ' + route);
}
if (!server.includes("url.pathname === '/api/agent/run'") || !server.includes("arbitrary_code_execution: false")) throw new Error('Safe in-app agent route or execution boundary is missing');
if (!server.includes('const fileIntent = /') || !server.includes(String.raw`\b(?:create|make|save|export)\b`) || !server.includes(String.raw`'طلب المستخدم:\n' + taskText`) || !server.includes('if (fileIntent && !createdFiles.length)') || !server.includes('saveAgentArtifact')) throw new Error('Explicit file requests must deterministically execute file creation');
if (!server.includes("if (!filename) filename = 'saqr-output.txt'")) throw new Error('File creation must have a safe fallback filename');
if (!html.includes('API_BASE+\"/api/agent/run\"')) throw new Error('In-app agent UI is not connected to the execution endpoint');
if (!html.includes('search.addEventListener')) throw new Error('Missing Studio tool search filter');
if (!html.includes('function openL(el){if(!el)return;el.hidden=false;el.classList.remove("open");void el.offsetWidth;el.classList.add("open")}')) throw new Error('Settings sheets must open synchronously without animation-frame dependency');
if (!html.includes('#ov{z-index:1300;pointer-events:none}#ov.open{pointer-events:auto}')) throw new Error('Settings sheet overlay must remain above the workspace and accept clicks');
if (!html.includes('welcome-logo') || !html.includes('src="./icon.svg"')) throw new Error('Welcome screen must render the original falcon logo asset');
const studioStart = html.indexOf('function toolsSheet(){');
const studioEnd = html.indexOf('function ', studioStart + 20);
const studioSource = html.slice(studioStart, studioEnd > studioStart ? studioEnd : html.length);
const toolBlock = studioSource.match(/const tools=\[([\s\S]*?)\n \];/);
const toolEntries = toolBlock ? [...toolBlock[1].matchAll(/^  \["/gm)] : [];
if (toolEntries.length !== 19) throw new Error('Expected exactly 19 essential SAQR tools, found ' + toolEntries.length);
if (!server.includes('async function ownerConversationAdminRoute') || !server.includes('auth.user.id !== process.env.SAQR_AGENT_OWNER_USER_ID') || !server.includes('SUPABASE_SERVICE_ROLE_KEY') || !server.includes("await audit('view_conversation_messages'")) throw new Error('Owner conversation API must enforce owner identity and audit transcript access');
if (!html.includes('async function saqrOwnerConversationConsole') || !html.includes('/api/admin/conversations/')) throw new Error('Owner conversation console UI is missing or disconnected');
const ownerAuditMigration = fs.readFileSync('supabase/migrations/202612260001_saqr_owner_conversation_access_audit.sql', 'utf8');
if (!ownerAuditMigration.includes('enable row level security') || !ownerAuditMigration.includes('revoke all on public.saqr_admin_access_audit from anon, authenticated') || !ownerAuditMigration.includes('grant all on public.saqr_admin_access_audit to service_role')) throw new Error('Owner access audit table must remain unavailable to browser roles');
if (!studioSource.includes('المحادثة هي الأساس') || !studioSource.includes('اسأل صقر مباشرة')) throw new Error('Direct general chat guidance is missing');
if (!html.includes('function saqrStudioRunCommand')) throw new Error('Missing Studio command dispatcher');
if (!html.includes('async function liveSearch(queryText)')) throw new Error('Live search cannot accept a Studio command');
if (!html.includes('async function apiAuthHeaders')) throw new Error('Missing Supabase session header helper');
if (!html.includes('const dial=()=>SAUDI')) throw new Error('Saudi dialect policy is missing');
if (!html.includes('let cloudSyncTimer=null,cloudSyncBusy=false,cloudSyncAgain=false;')) throw new Error('Cloud sync state flags must be declared before syncCloud runs');
if (html.includes('if(S.theme==="auto")S.theme="dark"')) throw new Error('Automatic theme preference must not be overwritten during startup');
if (html.includes('$("menu").onclick=')) throw new Error('The mobile menu must have only one click handler');
if (!html.includes('aria-controls="saqr-sidebar"') || !html.includes('aria-expanded="false"')) throw new Error('Mobile menu accessibility state is missing');
for (const icon of ['messages-square','grid-2x2','bookmark','sliders-horizontal','user-round','info']) {
  const escaped = icon.replace(/-/g, '-');
  if (!html.includes('IC["' + escaped + '"]') && !html.includes('IC.' + escaped + '=')) throw new Error('Missing sidebar icon: ' + icon);
}
for (const feature of ['saqrStudioTracker', 'saqrStudioTasks', 'saqrStudioNotes', 'saqrStudioFocus', 'saqrStudioCalc', 'saqrStudioWordCount', 'saqrStudioExpenses', 'saqrStudioPassword', 'saqrStudioConvert', 'saqrStudioHijri', 'exportSlides', 'saqrProjects', 'saqrFlashcards', 'saqrDocStudio', 'saqrDataLab', 'saqrWritingHelper']) {
  if (!html.includes('function ' + feature + '(')) throw new Error('Missing SAQR Studio feature: ' + feature);
}
if ((html.match(/function toolsSheet\s*\(/g) || []).length !== 1) throw new Error('Expected exactly one active toolsSheet declaration');
const usedVars = [...html.matchAll(/var\(--([a-zA-Z0-9_-]+)\)/g)].map(x => x[1]);
const declaredVars = new Set([...html.matchAll(/--([a-zA-Z0-9_-]+)\s*:/g)].map(x => x[1]));
for (const name of new Set(usedVars)) if (!declaredVars.has(name)) throw new Error('Undefined CSS variable: --' + name);
if (!server.includes('Content-Type, Authorization, X-Workspace-Token')) throw new Error('CORS does not allow authenticated browser requests');
if (!server.includes('RENDER_GIT_COMMIT')) throw new Error('Missing deployed build commit diagnostics');
if (!server.includes("url.pathname === '/api/health'") || !server.includes("service: 'saqr'") || server.includes('conversation_sync_verified: false')) throw new Error('Public health endpoint must remain minimal and unauthenticated');
if (!server.includes("return typeof o === 'string' && ALLOWED.includes(o)")) throw new Error('CORS must allow only exact ALLOWED_ORIGINS entries');
if (!server.includes('Content-Security-Policy')) throw new Error('Content-Security-Policy header is missing');
if (server.includes('createDailyLimiter') || !server.includes('createDailyQuotaClient') || !server.includes('await enforceDailyQuota(auth, res)') || !server.includes('quotaClient.get(auth.token)')) throw new Error('Every authenticated API quota must use durable per-user Supabase storage');
const runner = fs.readFileSync('agent/runner.mjs', 'utf8');
if (!runner.includes('function safePath(input, { forWrite = false } = {})') || !runner.includes('safePath(args.path, { forWrite: true })')) throw new Error('Coding agent must block scripts/.github writes without blocking safe reads');
if (!server.includes('noFreeImageQuota') || !server.includes('الحصة المتاحة صفر') || !server.includes('إعادة المحاولة لن تحل المشكلة')) throw new Error('Image generation must explain zero free-tier quota accurately');
if (!server.includes("url.pathname === '/api/account/diagnostics'") || !server.includes('database_read_verified: databaseReadVerified') || !html.includes('فحص اتصال الحساب والمزامنة')) throw new Error('Account connection diagnostics are missing from the API or settings UI');
if (!server.includes("'cache-control': 'no-store'")) throw new Error('Static assets may remain cached after deployment');
const envExampleText = fs.readFileSync('.env.example', 'utf8');
const agentWorkflow = fs.readFileSync('.github/workflows/saqr-agent.yml', 'utf8');
const serverModel = (server.match(/GEMINI_MODEL = process\.env\.GEMINI_MODEL \|\| '([^']+)'/) || [])[1];
const envModel = (envExampleText.match(/^GEMINI_MODEL=(.+)$/m) || [])[1];
const workflowModel = (agentWorkflow.match(/GEMINI_MODEL:\s*([^\s]+)/) || [])[1];
if (!serverModel || serverModel !== envModel || serverModel !== workflowModel) throw new Error('Gemini model defaults must match across server, .env.example and coding workflow');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
for (const icon of manifest.icons || []) {
  const iconPath = icon.src.startsWith('./') ? icon.src.slice(2) : icon.src;
  if (!fs.existsSync(iconPath)) throw new Error('Missing PWA icon asset: ' + iconPath);
}
if (!fs.existsSync('icon.svg') || !fs.existsSync('icon-light.svg')) throw new Error('Missing original SAQR logo variants');
const lightFalcon = fs.readFileSync('icon-light.svg', 'utf8');
if (!lightFalcon.includes("<path fill='#000' fill-rule='evenodd'") || !lightFalcon.includes("viewBox='0 0 512 512'")) throw new Error('Light favicon must preserve the original falcon path in black on transparency');
if (!manifest.icons.some(icon => icon.src === 'icon-180.webp') || !manifest.icons.some(icon => icon.src === 'icon-512.webp')) throw new Error('PWA manifest must use installed app icons with backgrounds for reliable contrast');
if (!html.includes('icon-light.svg') || !html.includes('media="(prefers-color-scheme: light)"') || !html.includes('media="(prefers-color-scheme: dark)"')) throw new Error('Browser favicon must adapt to the operating-system color scheme');
if (!pkg.engines || !pkg.engines.node) throw new Error('Node engine is not declared');
if (!html.includes('أدوات صقر') || !html.includes('const dial=')) throw new Error('Missing unified Tools navigation or Saudi dialect guidance');
for (const designToken of ['SAQR 3.0 — visual refinement', '100dvh', 'env(safe-area-inset-top', 'env(safe-area-inset-bottom', 'prefers-reduced-motion:reduce', 'fonts.googleapis.com']) {
  if (!html.includes(designToken)) throw new Error('Missing SAQR 3.0 interface refinement: ' + designToken);
}
if (!html.includes('--bg:#fff') || !html.includes('--tx:#0a0a0a') || !html.includes(':root[data-theme="dark"]')) throw new Error('SAQR monochrome light/dark identity was changed');
if (!html.includes('home-prompts') || !html.includes('اكتب وصف') || !html.includes('اشرح لي فكرة') || !html.includes('ساعدني أقرر')) throw new Error('Missing conversation-first home shortcuts');
if (html.includes('const CARDS=[') || html.includes('className="cards"')) throw new Error('Specialized tools must not be duplicated on the home screen');
if (!html.includes('mkRow("compass","أدوات صقر",via(discover))')) throw new Error('The single Tools entry is missing from the side menu');
if (!html.includes('function toolsSheet(){') || !html.includes('const tools=[')) throw new Error('The unified Tools collection is missing');



const ignoreRules = fs.readFileSync('.gitignore', 'utf8');
for (const rule of ['.env', '!.env.example', 'node_modules/', 'npm-debug.log*']) {
  if (!ignoreRules.split(/\r?\n/).includes(rule)) throw new Error('Missing required .gitignore rule: ' + rule);
}

const envExample = fs.readFileSync('.env.example', 'utf8');
for (const key of ['GEMINI_API_KEY=', 'SUPABASE_URL=', 'SUPABASE_ANON_KEY=', 'DAILY_LIMIT=', 'SELF_URL=']) {
  if (!envExample.includes(key)) throw new Error('Missing environment template key: ' + key);
}
if (envExample.split(/\r?\n/).some(line => /^(GEMINI_API_KEY|SUPABASE_ANON_KEY|ANTHROPIC_API_KEY)=\s*[^#\s]/.test(line))) {
  throw new Error('The environment example must not contain real secrets');
}
if (!pkg.dependencies || !pkg.dependencies.mammoth) throw new Error('Word extraction dependency is not declared');
if (!pkg.engines.node || !pkg.engines.node.includes('22')) throw new Error('Node.js 22+ must be declared');
const readme = fs.readFileSync('README.md', 'utf8');
if (readme.includes('يجمع Claude وChatGPT وGemini')) throw new Error('README contains an obsolete provider claim');
if (readme.includes('انسخ `.env.example`') && !fs.existsSync('.env.example')) throw new Error('README points to a missing environment template');
const sw = fs.readFileSync('sw.js', 'utf8');
if (!sw.includes('self.clients.claim()')) throw new Error('Service worker must claim clients after activation');
if (/addEventListener\(['"]fetch['"]/.test(sw)) throw new Error('Network-only service worker must not install an empty fetch handler');
if (!html.includes('updateViaCache:"none"')) throw new Error('Service worker updates must bypass the script HTTP cache');

if (!html.includes("code:'auth'") || !html.includes('تعذّر التحقق من جلسة الدخول')) throw new Error('Chat must distinguish authentication failures from network failures');
if (!html.includes("typeof r.body.getReader==='function'") || !html.includes("consume(await r.text())")) throw new Error('Chat streaming must support browsers without ReadableStream readers');
if (!html.includes("chunk.replace(/\\r\\n/g,'\\n')")) throw new Error('Chat SSE parser must normalize CRLF line endings');
if (!html.includes("buf.indexOf('\\n\\n')") || html.includes("buf.indexOf('\\\\n\\\\n')")) throw new Error('Chat SSE parser must split actual newline-delimited events');
if (!html.includes('خادم صقر؛ قد تكون المشكلة من الخادم أو الاتصال')) throw new Error('Network errors must not falsely claim the device is offline');

if (!html.includes('function memoryTerms(value)') || !html.includes('function relevantMemory(limit=8)')) throw new Error('Missing relevance-based memory retrieval');
if (!html.includes('MEM_STOP') || !html.includes('selected.map(m=>m.t)')) throw new Error('Memory retrieval must filter common words and pass only selected notes');
if (!html.includes('const recent=(S.hist||[]).filter(m=>m&&m.role==="user"&&typeof m.content==="string").slice(-3)')) throw new Error('Memory retrieval must use recent user context for short follow-ups');
if (!html.includes('if(!query.size)return []')) throw new Error('Memory retrieval must not inject unrelated notes when the query has no useful terms');
if (!html.includes('score>=2') || !html.includes('coverage-a.coverage')) throw new Error('Memory retrieval must rank relevant notes and filter weak matches');
if (!html.includes('slice(0,40)') || !html.includes('slice(0,300)')) throw new Error('Existing memory capacity limits must remain intact');

const falconIcon = fs.readFileSync('icon.svg', 'utf8');
if (falconIcon.includes("<rect width='512' height='512' fill='#000'/>")) throw new Error('Falcon logo canvas must be transparent');
if (!falconIcon.includes("<path fill='#fff' fill-rule='evenodd'")) throw new Error('Original white falcon silhouette must be preserved');
if (!html.includes('.welcome-logo{background:transparent;filter:invert(1)}')) throw new Error('Transparent original logo must adapt to the light theme');
if (!html.includes(':root[data-theme="dark"] .welcome-logo{filter:none}')) throw new Error('Original white logo must remain white in dark theme');
if (!html.includes('#log.empty::before') || !html.includes('mask:var(--logo) center/contain no-repeat')) throw new Error('Subtle watermark must reuse the original falcon mark');
if (!html.includes('function memorySuggestionCandidate(value)') || !html.includes('async function saveMemoryAutomatically(value)')) throw new Error('Automatic memory capture flow is missing');
if (!html.includes('if(final&&memorySuggestion)await saveMemoryAutomatically(memorySuggestion)')) throw new Error('Successful user messages must be saved automatically without a confirmation card');
if (!html.includes('const preference=') || !html.includes('const stableFact=') || !html.includes('t.length>300')) throw new Error('Automatic memory must capture durable preferences and facts with a bounded length');
if (!html.includes('S.mem.push({id:Date.now(),t:t.slice(0,300)})') || !html.includes('await saveCloudMemory()')) throw new Error('Automatic memory must persist locally and await cloud sync');
if (!html.includes('كلمة المرور') || !html.includes('رقم الهوية') || !html.includes('بطاقة الائتمان')) throw new Error('Sensitive memory suggestion exclusions are missing');

if (!html.includes('resetPasswordForEmail') || !html.includes('PASSWORD_RECOVERY') || !html.includes('function passwordRecoverySheet()')) throw new Error('Email password recovery flow is missing');
if (!html.includes('auth.updateUser({password:pass.value})') || !html.includes('كلمتا المرور غير متطابقتين')) throw new Error('Password recovery must validate and save the new password');
if (!html.includes('authOAuth("apple")') || !html.includes('authOAuth("google")')) throw new Error('Google and Apple OAuth entry points must both be available');


if (!html.includes('function restoreBackupFile(file)') || !html.includes('استعادة نسخة احتياطية')) throw new Error('Backup restore action is missing');
if (!html.includes('file.size>10*1024*1024') || !html.includes('data.app!=="SAQR AI"') || !html.includes('data.version!==1')) throw new Error('Backup restore must validate size, app identity, and version');
if (!html.includes('const cleanMessages=(items)=>') || !html.includes('S.oasis=[...byId.values()]')) throw new Error('Backup restore must validate messages and merge conversations safely');
if (!html.includes('S.mem.length<40') || !html.includes('saveCloudMemory()')) throw new Error('Backup restore must preserve memory limits and cloud sync');

console.log('SAQR checks passed: syntax, protected API gates, Saudi guidance, unique Studio menu, CSS variables, CORS, and Studio features.');


const office = fs.readFileSync('agent/documents.js', 'utf8');
if (!office.includes('createOfficeArtifact') || !office.includes("'.docx'") || !office.includes("'.xlsx'") || !office.includes("'.pptx'")) throw new Error('Native Office artifact generators are missing');
if (!server.includes('bounded_multi_step') || !server.includes('for (let turn = 0; turn < 5; turn++)') || !server.includes('async function agentSearch')) throw new Error('Bounded multi-step agent loop is missing');
if (!server.includes('existing_files_modified: false') || !server.includes('arbitrary_code_execution: false')) throw new Error('Agent safety boundaries are missing');
if (!server.includes('typeof b.workspace_id === \'string\'')) throw new Error('Agent workspace continuity is missing');
if (!html.includes('saqr_agent_workspace_v1')) throw new Error('Agent workspace ID must persist across tasks on this device');

// Run the deny-by-default autonomous-agent path policy regression tests.
require('./agent-policy.test.js');

// Validate the private autonomous-engineering migration without connecting to production.
const engineeringMigration = fs.readFileSync('supabase/migrations/20261218180000_saqr_engineering_memory.sql', 'utf8');
for (const table of ['saqr_engineering_strategy', 'saqr_engineering_backlog', 'saqr_engineering_cycles', 'saqr_engineering_memory']) {
  if (!engineeringMigration.includes('private.' + table)) throw new Error('Missing private engineering table: ' + table);
  if (!engineeringMigration.includes('alter table private.' + table + ' enable row level security')) throw new Error('RLS is not enabled for ' + table);
}
const newline = String.fromCharCode(10);
if (!engineeringMigration.includes('revoke all on' + newline + '  private.saqr_engineering_strategy')) throw new Error('New engineering tables must deny browser roles');
if (engineeringMigration.includes('revoke all on all tables in schema private') || engineeringMigration.includes('revoke all on schema private')) throw new Error('Migration must not change privileges on unrelated private objects');
if (!engineeringMigration.includes('to service_role') || !engineeringMigration.includes('public.saqr_engineering_lease_task')) throw new Error('Backend-only PostgREST lease wrapper is missing');
if (!engineeringMigration.includes('for update skip locked')) throw new Error('Task lease must be concurrency-safe');
if (!engineeringMigration.includes('as $saqr$') || !engineeringMigration.includes('$saqr$;')) throw new Error('PostgREST lease wrapper SQL delimiter is invalid');
if (!engineeringMigration.includes("b.status = 'leased' and b.lease_expires_at < now()")) throw new Error('Expired task leases must be recoverable');
if (!engineeringMigration.includes("(status = 'leased' and lease_owner is not null and lease_expires_at is not null)") || !engineeringMigration.includes("(status <> 'leased' and lease_owner is null and lease_expires_at is null)")) throw new Error('Lease fields must be present only while a task is leased');
if (!engineeringMigration.includes('check (lease_owner is null or length(btrim(lease_owner)) > 0)')) throw new Error('Lease worker IDs must not be blank');
if (!engineeringMigration.includes("nullif(btrim(p_worker_id), '') is not null") || !engineeringMigration.includes('lease_owner = left(btrim(p_worker_id), 120)')) throw new Error('Lease function must reject blank worker IDs and trim accepted IDs');
if (engineeringMigration.includes('grant usage on schema private to service_role') || engineeringMigration.includes('grant execute on function private.lease_saqr_engineering_task')) throw new Error('Private schema/function privileges must not be broadened for the service role');
if (!engineeringMigration.includes('foreign key (owner_user_id, task_id)') || !engineeringMigration.includes('foreign key (owner_user_id, source_cycle_id)')) throw new Error('Engineering references must be tenant-consistent');
if (engineeringMigration.includes('grant all on all tables in schema private to authenticated')) throw new Error('Private engineering tables must never be granted to authenticated users');

if (!server.includes("url.pathname === '/api/engineering/plan'") || !server.includes('buildEngineeringCyclePlan(state)'))
  throw new Error('Authenticated engineering cycle planning route is missing');

const engineeringWriteMigration=fs.readFileSync('supabase/migrations/20261218200000_saqr_engineering_write_api.sql','utf8');
for(const fn of ['saqr_engineering_start_cycle','saqr_engineering_lease_specific_task','saqr_engineering_finish_task','saqr_engineering_finish_cycle','saqr_engineering_propose_memory']) {
 if(!engineeringWriteMigration.includes('function public.'+fn)) throw new Error('Missing engineering write RPC: '+fn);
 if(!engineeringWriteMigration.includes('revoke all on function public.'+fn)) throw new Error('Engineering RPC is not revoked from browser roles: '+fn);
}
if(!server.includes("url.pathname.startsWith('/api/engineering/')")||!server.includes('engineeringMemoryWriteRoute(req,res,url)')) throw new Error('Engineering write API router is missing');
if(!server.includes("const eligible=plan.plan.find(item=>item.id===b.task_id&&item.recommendation==='eligible_for_lease')")) throw new Error('Task lease must re-check planner eligibility before claiming');
