'use strict';

const { spawn } = require('node:child_process');
const net = require('node:net');

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForHealth(base, child) {
  const deadline = Date.now() + 15000;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Server exited before becoming healthy');
    try {
      const response = await fetch(base + '/api/health', { signal: AbortSignal.timeout(1500) });
      if (response.ok) return response;
      lastError = new Error('Health endpoint returned HTTP ' + response.status);
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw lastError || new Error('Server health check timed out');
}

(async () => {
  const port = await freePort();
  const base = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), SELF_URL: base, GEMINI_API_KEY: '', SUPABASE_URL: '', SUPABASE_ANON_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.resume();
  child.stderr.resume();
  try {
    const healthResponse = await waitForHealth(base, child);
    const health = await healthResponse.json();
    if (!health.ok || health.service !== 'saqr' || !health.agent || health.agent.execution !== false)
      throw new Error('Health endpoint payload is invalid');
    if (health.status !== 'degraded' || health.auth.conversation_sync !== false || health.auth.conversation_sync_verified !== false)
      throw new Error('Health must not report unconfigured or unverified cloud sync as ready');
    if (!health.capabilities || health.capabilities.voice.realtime_conversation !== false ||
        health.capabilities.documents.native_docx_export !== true ||
        health.capabilities.documents.native_xlsx_export !== true ||
        health.capabilities.documents.native_pptx_export !== true ||
        health.capabilities.documents.native_pdf_export !== false ||
        health.capabilities.agent.autonomous_execution !== false)
      throw new Error('Capability diagnostics must accurately distinguish implemented from unavailable features');

    const imageResponse = await fetch(base + '/api/images/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: 'a falcon' }) });
    if (![401, 503].includes(imageResponse.status)) throw new Error('Image generation endpoint must reject unauthenticated or unconfigured requests');

    const diagnosticsResponse = await fetch(base + '/api/account/diagnostics');
    if (![401, 503].includes(diagnosticsResponse.status))
      throw new Error('Account diagnostics endpoint must reject unauthenticated or unconfigured requests');

    const appResponse = await fetch(base + '/');
    const appHtml = await appResponse.text();
    if (!appResponse.ok || !appHtml.includes('<html lang="ar" dir="rtl">'))
      throw new Error('Application root did not serve the Arabic RTL interface');
    if (appResponse.headers.get('cache-control') !== 'no-store')
      throw new Error('Application HTML must not be cached by the browser');

    if (!appHtml.includes('src="./icon.svg"') || !appHtml.includes('data-saqr-action="settings"'))
      throw new Error('Welcome falcon logo or settings action is missing from the served app');

    const iconResponse = await fetch(base + '/icon.svg');
    const iconSvg = await iconResponse.text();
    if (!iconResponse.ok || !iconSvg.includes('<svg') || !(iconResponse.headers.get('content-type') || '').includes('image/svg+xml'))
      throw new Error('Original falcon SVG is not served correctly');

    const manifestResponse = await fetch(base + '/manifest.webmanifest');
    const manifest = await manifestResponse.json();
    if (!manifestResponse.ok || !(manifest.icons || []).some(icon => icon.src === 'icon-180.webp') || !(manifest.icons || []).some(icon => icon.src === 'icon-512.webp'))
      throw new Error('PWA manifest does not reference the installable app icons');

    const lightIconResponse = await fetch(base + '/icon-light.svg');
    const lightIconSvg = await lightIconResponse.text();
    if (!lightIconResponse.ok || !lightIconSvg.includes("fill='#000'") || !(lightIconResponse.headers.get('content-type') || '').includes('image/svg+xml'))
      throw new Error('Light-theme favicon variant is not served correctly');

    for (const iconPath of ['/icon-180.webp', '/icon-512.webp']) {
      const icon = await fetch(base + iconPath);
      if (!icon.ok || !(icon.headers.get('content-type') || '').includes('image/webp'))
        throw new Error('PWA icon asset is not served correctly: ' + iconPath);
    }

    const workerResponse = await fetch(base + '/sw.js');
    const worker = await workerResponse.text();
    if (!workerResponse.ok || !worker.includes('self.clients.claim()'))
      throw new Error('Service worker endpoint did not serve the current worker');

    console.log('SAQR smoke tests passed: server startup, health endpoint, RTL app, original falcon logo, PWA assets, no-store headers, and service worker.');
  } finally {
    child.kill('SIGTERM');
  }
})().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
