# SAQR AI — Technical Baseline

## Purpose

This document records the repository baseline before the full product and model-development program. It is based on source inspection, not a complete manual acceptance test of every feature.

## Current architecture

- **Web client:** A progressive web app served from `index.html`. The main UI, styling, browser-side state, and most interactions currently live in one large HTML file with inline JavaScript.
- **Application server:** Node.js HTTP server in `server.js`. It serves static assets and exposes authenticated APIs for chat, account data, conversations, search, image generation, workspaces, and agent operations.
- **Model providers:** Gemini is the primary provider. Claude is an optional fallback. SAQR does not currently own a separately trained foundation model.
- **Identity and data:** Supabase Auth, Postgres, and Storage are used for accounts and user-scoped data. Six public tables were present in the inspected project.
- **Agent runtime:** `agent/runner.mjs` is a repository coding agent workflow. The in-app agent has bounded task operations and workspace APIs; it is not an unrestricted shell or production deployment agent.
- **Documents:** `agent/documents.js` contains native Office artifact generation. The app also has document extraction and export paths.
- **Tests:** `npm test` runs syntax/configuration checks, security, quota, UI, agent, intelligence, presentation, and smoke tests. `npm run verify` adds dependency audit and SBOM generation.

## Confirmed capabilities from source

- Arabic RTL interface and Saudi dialect policy.
- Email/password authentication flow and Google/Apple OAuth entry points.
- Chat streaming and account-scoped conversation APIs.
- Live search and image-generation API routes.
- Image/PDF attachment handling in supported chat flows.
- Browser speech recognition for dictation and SpeechSynthesis for spoken output.
- Memory retrieval and explicit memory-save suggestion flow.
- Agent planning, bounded execution, workspace file operations, and Office artifact generation.

These are code-level findings. External provider configuration, browser support, quota availability, and end-to-end user experience still require runtime testing.

## Important gaps and risks to address

1. **Large coupled files:** The web client and server are difficult to maintain as single large files. Refactor incrementally behind stable interfaces; do not perform a risky one-shot rewrite.
2. **Provider resilience:** There is no demonstrated end-to-end model router with capability-aware provider selection, circuit breakers, and consistent quota handling across providers.
3. **Voice experience:** Current browser dictation plus speech synthesis is not a persistent, low-latency, full-duplex voice conversation.
4. **Cross-device validation:** Auth and cloud sync code exists, but multi-device consistency, conflict handling, and recovery need explicit acceptance tests.
5. **Operational visibility:** Health and deployment diagnostics exist; structured request tracing, provider latency/error metrics, and user-visible incident reporting need improvement.
6. **Agent isolation:** Never execute user-provided code in the web server process. Any future execution must use an isolated sandbox with resource, time, filesystem, and network limits.
7. **Independent model:** SAQR Core needs a separately governed data pipeline, licenses, evaluation suite, training plan, and compute budget. Do not describe it as trained until reproducible evaluation supports that claim.
8. **Security posture:** Recheck Supabase Auth settings, leaked-password protection, RLS policies, storage policies, secret handling, rate limits, and dependency advisories before public scale.

## Safe development rules

- Keep `main` deployable; all changes start in a feature branch.
- Make small pull requests with a narrow scope.
- Run `npm test` and `npm run audit` when relevant.
- Never put API keys, service-role keys, personal data, or production user content in Git.
- Database changes require a migration, a rollback plan, and review against the live schema.
- Do not enable paid services or change production environment variables without explicit approval.
- A feature is complete only after implementation, tests, and a user-facing acceptance check.

## Baseline next actions

1. Establish modular boundaries for server routes, provider adapters, persistence, and browser UI.
2. Add contract tests around the existing API before moving code.
3. Build a provider adapter interface and a deterministic routing policy.
4. Add observability and operational diagnostics.
5. Improve voice, document, and agent capabilities only after their backend contracts are stable.
6. Start SAQR Core as an independent experimental track with documented datasets and evaluations.
