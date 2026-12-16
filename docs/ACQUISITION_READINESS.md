# SAQR AI — Acquisition Readiness

**Project:** SAQR AI (صقر)  
**Repository:** basimalfahidi/-saqr-ai  
**Prepared:** 2026-12-16  
**Status:** Internal preparation document — not a valuation, legal opinion, or claim of verified production readiness.

## Executive summary

SAQR AI is an Arabic, right-to-left AI assistant application with a Saudi-Arabic product voice. The current repository describes a Node.js server, a browser/PWA-style interface, Google Gemini as the primary AI provider, optional Anthropic Claude fallback, and optional Supabase authentication, conversation storage, user data, and private workspace storage.

The product has a meaningful working-code foundation, but a buyer should not be told that every feature is production-ready until the checks in this document have been completed and evidenced.

## What a buyer should receive

1. Source repository and a clean, reproducible release tag.
2. Application source, server source, tests, deployment configuration, and operating documentation.
3. Brand assets that the seller can lawfully transfer (name, logo artwork, interface assets, and written brand guidelines).
4. A dependency and third-party service register, including the limits of transferable rights.
5. A security and privacy review, including confirmation that no secrets or personal data are present in Git history or release artifacts.
6. Demonstrated deployment, health checks, test results, and a list of known limitations.
7. A handover package: architecture, environment-variable names, setup instructions, backup/restore instructions, and operational runbook. Secret values must be transferred securely by the parties, never committed to source control.

## Current capability inventory (repository-described; verification required)

- Arabic RTL interface and light/dark themes.
- Chat using Gemini; optional Claude fallback.
- Streaming responses (SSE), as described in server source.
- Image and PDF input; Word text extraction using Mammoth.
- Search and image-generation flows that depend on configured external provider capabilities and quotas.
- Supabase-backed authentication, conversations, account data, and private file storage when correctly configured.
- Document and presentation generation dependencies.
- Automated checks and smoke/security/UI/agent/intelligence/presentation test scripts.

## Known gaps and buyer-facing disclosures

- External AI provider access, quotas, model availability, and pricing are controlled by the providers and do not transfer with the source code.
- Supabase projects, accounts, billing, domains, and Render services are separate assets; transferability must be confirmed with each provider.
- Subscription/payment features are documented as not enabled in the current README.
- Current usage limiting is described as in-memory and is not durable across restarts or multiple server instances.
- Conversation synchronization is described as basic, not real-time collaborative synchronization.
- Social sign-in providers require separate configuration.
- The isolated SAQR Core inference scaffold in PR #52 is not yet integrated into production and is not evidence of a proprietary model trained from scratch.
- A successful GitHub check does not by itself prove that the current Render deployment is live or that every production integration works.

## Release gates

### Gate A — Source and reproducibility
- [ ] Review all active branches and open pull requests; merge only reviewed, non-conflicting work.
- [ ] Run `npm ci` and the full `npm test` suite from a clean checkout.
- [ ] Pin and review dependencies; generate an SBOM.
- [ ] Confirm the deployed commit matches the release commit.
- [ ] Create a signed/tagged release and archive the exact source snapshot.

### Gate B — Security and privacy
- [ ] Scan current files and full Git history for secrets.
- [ ] Rotate any key that may ever have been exposed.
- [ ] Verify CORS allowlist, authentication, authorization, RLS, storage policies, upload validation, request limits, and rate limiting.
- [ ] Perform dependency vulnerability and static security scans.
- [ ] Publish privacy policy, terms of use, data retention, deletion, and incident-response procedures.
- [ ] Verify that logs do not contain tokens, prompts, private documents, or unnecessary personal data.

### Gate C — Product quality
- [ ] Test sign-up, sign-in, sign-out, password recovery, and account deletion.
- [ ] Test conversation persistence across two devices.
- [ ] Test image, PDF, and DOCX uploads including malformed and oversized files.
- [ ] Test search and image-generation success, quota exhaustion, and provider outages.
- [ ] Test accessibility, responsive layouts, Arabic RTL, and both themes.
- [ ] Measure latency, error rate, availability, and cost per active user.

### Gate D — Ownership and transfer
- [ ] Confirm the seller owns or has transferable rights to all original code and brand assets.
- [ ] Review every dependency and asset license; record third-party and open-source components.
- [ ] Confirm contractor/contributor assignments and permissions, if any.
- [ ] Check the SAQR / SAQR AI name and logo for trademark conflicts and registration status.
- [ ] Confirm transfer rules for GitHub, Render, Supabase, domains, and other vendor accounts.
- [ ] Prepare an asset purchase agreement and a secure handover checklist with qualified counsel.

## Transaction approach

Do not advertise a guaranteed valuation or describe SAQR AI as a proprietary foundation model. Present it as an AI application/product with an integration architecture unless and until a separately owned model is trained, evaluated, and documented. Share a demo and redacted technical pack first; provide repository access and sensitive operational details only after buyer qualification and an appropriate confidentiality process.

## Definition of ready to market

SAQR AI is ready for a serious buyer review when all release gates have evidence, known gaps are disclosed, the demo is reproducible, ownership and licenses are documented, and the seller can demonstrate a clean handover without sharing secrets in public.
