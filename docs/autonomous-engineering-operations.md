# SAQR Autonomous Engineering Operations

## Objective

Make SAQR improve itself continuously from an explicit product strategy, without requiring the owner to write a task or start every cycle. The owner sets the product direction and risk boundaries; the autonomous operator owns routine inspection, planning, implementation, testing, and reporting.

This document is an implementation plan, not a claim that continuous autonomy is already enabled.

## Current verified baseline

- The coding-agent workflow is `.github/workflows/saqr-agent.yml`.
- It currently runs only through `workflow_dispatch`; there is no active schedule.
- Each run receives one task, starts an isolated branch, and invokes `agent/runner.mjs`.
- The runner has a bounded tool set: list/read/write repository files and run `npm test`.
- The runner is stateless between runs: it does not load or save a durable backlog, engineering memory, decisions, or previous-cycle outcomes.
- A run can open a draft PR only after the full test command succeeds and the changed paths pass `scripts/agent-policy.js`.
- The workflow does not merge or deploy changes.
- A recent development run passed `npm test` but failed `git diff --check` due to trailing whitespace; no PR was opened. This confirms formatting validation is an important gate.

## Target operating model

1. **Product strategy** — Maintain a durable set of goals, non-goals, quality targets, and risk limits. The owner changes this strategy, not individual coding tasks.
2. **Engineering memory** — Persist accepted decisions, repository map, completed work, known defects, failed approaches, and outstanding risks. Treat repository content and model output as untrusted input.
3. **CTO planner** — At the start of each cycle, inspect project health and backlog, choose one highest-value task, define acceptance criteria, and record why it was selected.
4. **Specialist execution** — Delegate bounded work to coding, testing, security, search-quality, and documentation roles. Initially these can be isolated prompts/tools under one orchestrator; separate agents are not required to deliver the first version.
5. **Verification** — Run formatting/diff checks, targeted regression tests, the full test suite, and security checks appropriate to the change. A failed gate blocks publication.
6. **Proposal and learning** — Open a draft PR with a concise risk report, test evidence, and rollback notes. Record outcomes and update the backlog only after observing the result.
7. **Operations and alerts** — Publish a cycle summary and alert on failures, repeated no-op cycles, budget exhaustion, or security escalation.

## Delivery phases

### Phase 0 — Stabilize the existing worker

- Fix the agent's output discipline so generated files are normalized and `git diff --check` is run before the full suite.
- Add tests for the runner's path restrictions, tool-call budget, test-result tracking, and failure behavior.
- Ensure every write is restricted to an explicit allowlist and every cycle has a strict time/token budget.
- Keep workflow, policy, authentication, secrets, deployment, billing, and database migration changes outside autonomous write permissions.

### Phase 1 — Durable strategy, backlog, and memory

- Define versioned strategy and risk-policy records.
- Add durable cycle records with: selected task, rationale, changed paths, test evidence, PR URL, outcome, and next action.
- Add a deduplicated backlog with priority, impact, confidence, acceptance criteria, and dependency links.
- Use a human-reviewed schema change and least-privilege database role before connecting persistent storage.
- Never store API keys, credentials, personal data, or raw secret-bearing logs in engineering memory.

### Phase 2 — CTO planning and bounded execution

- Add a planner stage that selects work from the approved strategy and backlog without owner-written prompts.
- Require a written task contract: scope, allowed paths, acceptance criteria, test plan, and rollback notes.
- Execute one small task per cycle in an isolated branch/worktree.
- Stop and request human review for ambiguous scope, protected paths, data migrations, security-sensitive behavior, or repeated failures.

### Phase 3 — Controlled automation

- Start with a low-frequency scheduled dry-run that only audits and writes a report.
- Enable scheduled draft-PR cycles only after the dry-run, runner tests, policy tests, and security review pass.
- Use concurrency locks, duplicate-PR protection, maximum cycle budgets, retry limits, and an automatic circuit breaker.
- Do not grant automatic merge, production deploy, secret management, or destructive database permissions.

### Phase 4 — Measured continuous improvement

- Track test reliability, escaped defects, PR acceptance rate, cycle cost, duplicate work, search quality, latency, and rollback rate.
- Promote only changes with measurable evidence.
- Reprioritize from observed outcomes; do not let the agent rewrite its own permissions or safety policy.
- Review autonomy boundaries periodically.

## Non-negotiable safety rules

- Draft PRs are the default publication mechanism.
- No autonomous merge or production deployment.
- No edits to workflow files, agent runtime, policy engine, permissions, secrets, authentication, billing, or migrations without explicit human review.
- No self-expansion of tool permissions.
- Full tests and diff validation must pass before a proposal is published.
- Failed or uncertain work is recorded, not silently retried forever.
- The schedule stays disabled until Phases 0–2 have passed their verification and security review.

## Immediate next implementation tasks

1. Add runner-level regression tests and whitespace normalization/validation.
2. Design the minimal durable strategy, backlog, and cycle-state schema.
3. Implement read-only health/planning mode and produce a cycle report.
4. Add a scheduled dry-run only after the above controls are verified.
5. Graduate to draft-PR automation; keep merge and deploy human-controlled.
