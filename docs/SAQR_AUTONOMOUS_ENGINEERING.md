# SAQR Autonomous Engineering Team

## Purpose

Build a controlled engineering system that continuously improves SAQR without giving an AI agent unrestricted access to production, credentials, user data, or deployment controls.

This is an engineering operating plan, not a claim that every capability below is already implemented. A capability is complete only after its code, tests, operational controls, and evidence are present.

## Operating model

The team is a set of bounded software agents coordinated by GitHub Actions and the existing SAQR runtime:

- **Engineering lead / orchestrator:** selects one evidence-backed task, assigns a bounded role, tracks dependencies, and records the outcome.
- **Product and planning agent:** maintains the feature inventory, compares implemented behavior with the product roadmap, and proposes prioritized gaps.
- **Application engineer:** makes small, focused changes to application code and tests.
- **Search and knowledge engineer:** improves Arabic retrieval, crawling policy, ranking, citations, and knowledge quality.
- **AI quality engineer:** maintains repeatable Arabic and English evaluation sets, regression checks, groundedness, and refusal tests.
- **Security engineer:** reviews trust boundaries, authentication, authorization, file handling, SSRF, dependencies, secrets exposure, and abuse controls.
- **Quality and reliability engineer:** runs tests, checks performance budgets, inspects regressions, and validates rollback readiness.
- **UX engineer:** proposes accessible, mobile-first improvements while preserving the approved SAQR visual identity.
- **Data and operations engineer:** reviews retention, backups, quotas, observability, and operational health.

Agents are software automation, not independent human employees. They operate only during configured runs and within explicit tool and path permissions.

## Change classes and release authority

### Class A — eligible for automatic merge after all gates pass

Only narrowly scoped changes in explicitly allowlisted application, test, and documentation paths may be eligible. Examples include a focused bug fix in a search-ranking module with regression tests.

Automatic merge must require:
1. A pull request from the trusted same-repository automation identity.
2. A clean diff and no unexpected generated files.
3. All required CI checks successful on the exact PR head SHA.
4. Full project tests and security/dependency checks successful.
5. A machine-readable changed-path policy check that rejects mixed safe/unsafe changes.
6. No unresolved high/critical security finding.
7. A successful independent review job that is separate from the coding agent.
8. A merge queue or equivalent serialized merge policy where supported.
9. Production deployment health checks and a documented rollback path.

If any check is skipped, pending, cancelled, unavailable, or inconclusive, the change is not eligible for automatic merge.

### Class B — human approval required

Never auto-merge changes touching:
- Authentication, authorization, session handling, account recovery, or access boundaries.
- Secrets, tokens, environment variables, key management, or provider credentials.
- GitHub Actions workflows, repository permissions, branch rules, release automation, or deployment configuration.
- Database schema, migrations, RLS policies, storage ownership, backups, or retention rules.
- Billing, subscriptions, payments, quotas, rate limits, or user entitlements.
- File upload/download boundaries, sandboxing, code execution, crawler network policy, or SSRF protections.
- Production infrastructure, domains, networking, or resource plans.
- User privacy, consent, data export, or deletion behavior.

A change that mixes Class A and Class B paths is Class B.

## Security baseline

- Apply least-privilege permissions to every workflow and job.
- Do not expose production secrets to pull-request code or untrusted agent prompts.
- Never place credentials, user conversations, private datasets, or production snapshots in Git.
- Treat prompts, repository files, web pages, and retrieved documents as untrusted input.
- Keep coding-agent tools allowlisted; no arbitrary shell, network, or unrestricted filesystem access.
- Require explicit path validation and deny-by-default write permissions.
- Validate and bound all user-controlled input, uploads, archive extraction, crawler redirects, response sizes, and timeouts.
- Keep authentication and authorization checks server-side on every protected route.
- Preserve Supabase RLS and owner-scoped data access; never weaken policies to make tests pass.
- Add secret scanning, dependency vulnerability scanning, static analysis, and security regression tests to CI.
- Record security findings without logging secrets or sensitive user content.
- Use short-lived credentials and rotate any credential suspected of exposure.

## Quality and release gates

A release candidate must pass:
- Existing complete test suite on Node.js 22.
- Syntax and static checks.
- Dependency audit at high severity or above.
- Secret scanning and static security analysis.
- SBOM generation and retention as a build artifact.
- Targeted regression tests for every changed behavior.
- Arabic-first evaluation for search relevance, factual grounding, citation integrity, and dialect policy.
- Accessibility and mobile UI smoke tests for interface changes.
- Runtime health and error-rate checks after deployment.

A green unit-test run alone is not proof that a feature is production-ready. The exact commit, test results, security results, and deployment result must be recorded.

## Autonomous improvement cycle

1. Inspect current health, open incidents, feature inventory, and evaluation failures.
2. Select one small task with evidence and measurable acceptance criteria.
3. Create an isolated branch and a task-specific plan.
4. Make the smallest viable change and add regression tests.
5. Run the complete test and security pipeline.
6. Open a pull request with changed-path classification, test evidence, risks, and rollback notes.
7. Let an independent gate decide whether it is Class A or Class B.
8. Auto-merge only eligible Class A changes after all required checks succeed; otherwise wait for human approval.
9. Deploy through the configured production pipeline only after the repository's release policy permits it.
10. Verify health, record the outcome, and roll back automatically when a defined critical health threshold is breached.
11. Feed verified failures and opt-in feedback into future evaluation work; do not train on private conversations by default.

## Product capability inventory

The following items are roadmap targets and must not be represented as complete until verified end-to-end:

- Saudi-Arabic chat quality and consistent Saudi dialect in text and voice.
- Reliable live web search with source citations and freshness indicators.
- Search and knowledge indexing with durable, owner-scoped storage, ingestion controls, and retrieval evaluation.
- Image understanding and image generation with separate capacity, safety, and cost controls.
- PDF and Office document ingestion with file limits, malware-safe processing, and privacy controls.
- Voice input/output with clear consent, interruption handling, and accessibility.
- User accounts and secure account lifecycle.
- Subscription tiers, billing, entitlements, and quota enforcement.
- Saved conversations and user-controlled memory/retention.
- Presentation and document generation with validation and safe downloads.
- Monitoring, incident response, backups, restore drills, and service-level objectives.
- SAQR-owned model research only when lawful datasets, compute, benchmarks, and licensing are available.

## Current known boundaries

The current repository already has a scheduled Gemini coding agent that opens pull requests, a broad Node.js test suite, security-related tests, a dependency audit script, and quality-gate workflows. The coding agent currently cannot write workflow files, package manifests, or its own runner and does not merge or deploy.

The search engine and knowledge system are prototypes with bounded crawling and per-user storage paths. They are not a web-scale search service. The existing chat still uses external model providers; an independently trained SAQR foundation model is not present. Independent image generation and a production-grade voice stack must be treated as separate projects.

## Rollback and incident rules

- Keep production deploys traceable to an immutable commit.
- Preserve the last known-good deploy and document the rollback command/path.
- Stop autonomous merges when tests, security scans, or production health checks become unavailable.
- Automatically disable the autonomous merge path after a critical incident until a human re-enables it.
- Never let an agent suppress, rewrite, or delete a failing test or security finding merely to pass a gate.
