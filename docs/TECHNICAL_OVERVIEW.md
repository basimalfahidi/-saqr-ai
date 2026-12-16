# SAQR AI — Technical Overview

**Prepared:** 2026-12-16  
**Evidence level:** Based on the current `main` branch source and README; runtime behavior still requires verification.

## Product shape

SAQR AI is a web/PWA-style Arabic AI assistant. The browser interface is served by the Node.js application and communicates with its API. The product direction is a clean black-and-white visual system, Arabic RTL layout, and Saudi dialect as the default product voice.

## Runtime components

| Component | Current implementation described by repository | Buyer consideration |
|---|---|---|
| Web interface | `index.html`, web manifest, service worker, SVG icons | Validate mobile/desktop, accessibility, cache update behavior |
| API server | Node.js built-in HTTP server in `server.js` | Add production observability and deployment verification |
| Primary AI | Google Gemini API | Provider key, quotas, model lifecycle, and pricing are external |
| Optional fallback | Anthropic Claude API | Optional; requires separate account/key and model verification |
| Authentication | Supabase bearer-token verification | Verify provider configuration and full auth lifecycle |
| Data | Supabase REST access for conversations, messages, and user data | Verify SQL schema, RLS, backup, retention, deletion |
| File storage | Supabase Storage private workspace bucket | Verify policies, size limits, signed URL behavior, backup |
| Office files | Mammoth, docx, exceljs, pptxgenjs | Review dependency licenses and generated-file tests |
| Hosting | Render deployment described by project history/README | Confirm service, environment, deploy, health and rollback |

## API and security design observations

The current server source includes:
- Explicit CORS origin allowlisting.
- Request-body size limits and upload MIME/signature checks.
- Supabase bearer-token verification for account routes.
- Per-user/IP daily limiting.
- Streaming response support and upstream request timeouts.
- Private workspace storage operations.

These are code-level observations, not a substitute for penetration testing or live configuration review. Verify that every protected route enforces authorization and that Supabase RLS policies independently enforce ownership.

## Current architectural limitations to resolve

1. Daily quotas now use an atomic Supabase RPC backed by an RLS-protected per-user UTC-day table. Re-test authenticated consumption after deployment and monitor database latency.
2. Add structured logs, request IDs, metrics, alerting, and a documented incident response process.
3. Add automated backup/restore and account-data export/deletion tests.
4. Make provider routing, retry behavior, and quota exhaustion explicit and observable.
5. Verify that all browser assets and service-worker caches update consistently after deployment.
6. Establish a reproducible CI release pipeline and deploy only tested commits.
7. Add cost controls and per-account usage accounting before any paid or high-volume launch.

## Environment variable names

The README documents these names. Values must remain in the hosting provider's secret manager and must never be written into this document:
- `GEMINI_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (or documented publishable-key equivalent)
- `SUPABASE_WORKSPACE_BUCKET`
- `GEMINI_MODEL`
- `GEMINI_IMAGE_MODEL`
- `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` (optional)
- `DAILY_LIMIT`
- `SELF_URL`
- `ALLOWED_ORIGINS`

## Model ownership statement

The current production architecture uses third-party model APIs. The presence of the SAQR brand, system prompt, routing logic, and application code does not mean SAQR owns or has trained the underlying Gemini or Claude foundation models. The separate `saqr-core/` scaffold must be described as experimental/self-hosted inference infrastructure unless independent training and evaluation evidence exists.
