# SAQR AI — Comprehensive Development Roadmap

## Product direction

Build two connected but separately governed products:

1. **SAQR AI application:** a polished Arabic-first assistant that uses the strongest affordable models and tools available.
2. **SAQR Core:** an experimental independent model track that begins with open-weight models and progresses through Arabic/Saudi adaptation, evaluation, and fine-tuning. Training a competitive foundation model from scratch is a long-term research project, not an immediate free-tier task.

## Workstreams and acceptance criteria

### 0. Stability and engineering foundation
- Preserve the currently deployed release.
- Add contract tests for chat, account, search, image, workspace, and agent APIs.
- Introduce structured logs with request IDs and redact credentials and personal data.
- Define environment configuration validation and deployment smoke checks.
- Acceptance: full test suite passes; health endpoint is healthy; existing user flows remain unchanged.

### 1. Incremental architecture refactor
- Split server routes into focused modules: auth/account, chat, search, images, workspace, and agent.
- Split provider calls into adapters with a shared request/response contract.
- Separate persistence and quota services from HTTP handlers.
- Modularize the browser app by feature while preserving current RTL layout and behavior.
- Acceptance: no route contract changes without tests; UI and API smoke tests pass after each extraction.

### 2. Intelligent model routing
- Define provider capabilities: text, vision, document input, streaming, tool use, and context limits.
- Route by task capability, configured availability, latency, and quota state.
- Add timeouts, bounded retries, circuit breakers, and safe fallback behavior.
- Expose the selected provider/model in diagnostics without leaking secrets.
- Acceptance: deterministic tests cover unavailable provider, quota exhaustion, timeout, malformed response, and fallback.

### 3. Memory and personalization
- Distinguish short-term conversation context from user-approved long-term memory.
- Add user controls to inspect, edit, export, and delete memory.
- Improve retrieval ranking and prevent irrelevant memory injection.
- Acceptance: user-scoped RLS tests and privacy/deletion tests pass.

### 4. Voice and multimodal experience
- Keep current browser dictation as a fallback.
- Add a real-time voice architecture only after choosing an affordable speech-to-text, text-to-speech, or realtime provider.
- Improve image understanding, PDF/Word extraction, and document chunking.
- Add safe artifact generation for DOCX, XLSX, PPTX, and PDF.
- Acceptance: test supported browsers, file types, size limits, interrupted streams, and accessibility.

### 5. Reliable task agent
- Maintain explicit user approval for destructive, external, financial, or publishing actions.
- Add durable task state, resumability, audit trail, and per-user workspaces.
- Execute code only in isolated sandboxes; never in the web server process.
- Add source citations and provenance to web-research tasks.
- Acceptance: sandbox escape tests, authorization tests, cancellation, timeout, and recovery tests pass.

### 6. SAQR Core independent model track
- Select a permissively licensed base model and verify its license and hardware requirements.
- Curate licensed Arabic and Saudi-dialect datasets with documented provenance and filtering.
- Build evaluation sets for Arabic instruction following, dialect quality, reasoning, coding, safety, and factuality.
- Establish baseline scores before fine-tuning.
- Run small experiments first (LoRA/QLoRA where hardware permits), compare against the base model, and retain reproducible configs.
- Publish model cards, dataset cards, and evaluation reports.
- Acceptance: repeatable improvement on held-out evaluation without unacceptable regressions.
- Do not claim training from scratch or provider independence until the model can be served independently and passes the published evaluation suite.

### 7. Product experience and accessibility
- Preserve monochrome light/dark identity and Saudi-only language experience.
- Improve mobile performance, installability, keyboard navigation, screen-reader labels, and empty/error states.
- Add settings for model behavior, memory, privacy, and accessibility.
- Acceptance: mobile and desktop UI smoke tests plus manual accessibility review.

### 8. Scale and reliability
- Load test chat streaming and concurrent sessions.
- Add shared rate limiting and quotas, provider cost controls, and abuse protection.
- Verify backups, restore drills, database indexes, and storage lifecycle policies.
- Acceptance: documented load-test thresholds, alerting, and successful restore drill.

### 9. Release readiness
- Maintain staging and production environments.
- Require CI, dependency audit, and deployment smoke tests.
- Use gradual rollout and rollback procedures.
- Acceptance: release checklist completed and no known critical security issues.

## Cost strategy

- Prefer free/open-source tooling for local development, testing, evaluation, and data processing.
- Use provider free tiers only as temporary development capacity; never assume free quotas are unlimited or stable.
- Start SAQR Core with small open-weight models and parameter-efficient fine-tuning, using free notebook GPUs when available.
- Do not create paid cloud resources, enable billing, or change production plans without explicit user approval.
- Keep an explicit cost estimate before any training or inference workload that may incur charges.

## Execution order

1. Stability/contract tests and baseline documentation.
2. Incremental server and client modularization.
3. Provider adapter and intelligent routing.
4. Memory and multimodal improvements.
5. Agent durability and sandbox execution.
6. SAQR Core evaluation and small fine-tuning experiments.
7. Scale, security, and release readiness.

This roadmap is intentionally staged. Work should be delivered as small tested pull requests rather than a single large rewrite.
