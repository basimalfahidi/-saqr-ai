# SAQR Autonomous Evolution Charter

Status: proposed operating charter. This document defines the long-term engineering destination; it does not activate schedules, automatic merges, or deployment permissions by itself.

## Mission

SAQR must continuously improve its own product and engineering system against a durable, versioned plan. The owner should not need to supply a new prompt for every cycle. The runtime must be able to resume from persisted strategy, backlog, accepted engineering memory, and cycle evidence.

The autonomous system is an engineering automation system, not an unrestricted self-modifying authority. It may improve implementation, tests, documentation, evaluation tools, and its own planning logic only within independently enforced boundaries.

## Authority model

- **Product owner:** sets the product direction and approves changes to this charter, risk policy, production data policy, credentials, infrastructure, and other protected controls.
- **SAQR CTO supervisor:** reads the active charter and strategy, measures progress, identifies gaps, prioritizes work, decomposes goals into bounded tasks, checks dependencies, and records decisions.
- **Specialist executors:** perform one leased task at a time using narrowly scoped tools and path allowlists.
- **Independent verifier:** evaluates the proposed diff, tests, security policy, and release evidence. The coding executor cannot approve its own work.
- **Release controller:** applies only the merge/deploy policy explicitly enabled by the owner and only after all required independent gates pass.

The ChatGPT assistant can help author and review the plan during interactive sessions. It is not a persistent background process and must not be represented as continuously supervising the deployed service. The deployed CTO supervisor is responsible for autonomous operation between sessions.

## Eight-stage evolution roadmap

### Stage 1 — Durable CTO mandate and progress tracking

Deliver:
- A versioned active strategy with mission, goals, non-goals, risk policy, and measurable milestones.
- A phase register with status, entry criteria, exit criteria, evidence links, and blockers.
- A deterministic supervisor that loads the strategy and current engineering state and emits the next recommended action.
- A durable decision log with rationale and idempotency keys.

Exit criteria:
- Restarting the service does not lose the active phase or next action.
- The same state produces the same plan.
- Missing, malformed, or conflicting strategy data fails closed.
- The supervisor cannot edit its own protected policy or permissions.

### Stage 2 — Engineering memory and learning loop

Deliver:
- Persisted cycle outcomes, failure categories, accepted lessons, and superseded lessons.
- Memory proposals remain untrusted until independently accepted.
- Retrieval returns only owner-scoped, accepted memories relevant to the current task.
- Repeated failure detection and cooldown/circuit-breaker behavior.

Exit criteria:
- Tests prove owner isolation, idempotency, retention limits, proposal/acceptance separation, and recovery after interrupted cycles.
- Unverified model output is never promoted directly into trusted memory.

### Stage 3 — Specialist engineering team

Deliver bounded roles for product planning, application engineering, search/knowledge, AI evaluation, security, quality/reliability, UX, and data/operations.
- Each role receives a task contract, allowed paths, tool limits, timeout, and acceptance criteria.
- The supervisor schedules one bounded task at a time initially.
- Specialists return evidence and a structured result; they cannot change their own permissions.

Exit criteria:
- Role routing is deterministic and covered by tests.
- Tasks cannot exceed their allowed paths, time, file count, or resource budget.
- Failures release leases safely and do not mark work complete.

### Stage 4 — Self-improvement engine

Deliver:
- A capability inventory comparing current verified capabilities against roadmap requirements.
- Gap detection that turns evidence-backed gaps into proposed backlog items.
- Evaluation-driven improvement of planner prompts, task decomposition, tests, and developer tools.
- Controlled experiments with baseline metrics, holdout tests, and regression thresholds.

Exit criteria:
- Self-improvement proposals include a measurable hypothesis and baseline.
- The system cannot weaken its own safety tests, path policy, release gates, or authorization model.
- A change to the supervisor or evaluator is assessed by an independent verifier and dedicated regression suite.

### Stage 5 — Reliable autonomous operations

Deliver:
- A managed recurring trigger with one active cycle per owner/repository.
- Durable leases, retry budgets, idempotency, timeouts, cancellation, and crash recovery.
- Cost and rate budgets with a circuit breaker.
- Operational health telemetry and notifications for blocked or sensitive work.

Exit criteria:
- Repeated trigger, duplicate delivery, process restart, provider outage, and expired-lease tests pass.
- A bounded pilot demonstrates stable operation before frequency is increased.
- Schedule activation is a separate, explicit release decision.

### Stage 6 — Independent verification and security

Deliver:
- Changed-path classification using deny-by-default rules.
- Independent test and security jobs isolated from the coding agent.
- Dependency audit, secret scanning, static analysis, targeted regression tests, and provenance.
- Artifacted evidence tied to the exact commit SHA.
- A tested rollback mechanism and post-deploy health checks.

Exit criteria:
- Any skipped, pending, cancelled, stale, or inconclusive required check blocks release.
- Mixed safe/protected changes are treated as protected.
- The verifier has no ability to edit the candidate patch.
- Security policy and credentials are not available to untrusted task prompts.

### Stage 7 — Graduated merge and deployment autonomy

Default state: disabled.

Potential Class A automatic release is limited to explicitly allowlisted low-risk code, tests, and documentation. It requires a trusted automation identity, clean patch, exact-SHA green CI, independent approval, no unresolved high/critical security finding, serialized merge, post-deploy health verification, and tested rollback.

Always require owner approval for changes involving:
- Authentication, authorization, identity, sessions, or user data access.
- Secrets, credentials, environment variables, or key management.
- CI workflows, repository permissions, branch protection, release policies, or deployment configuration.
- Database migrations, RLS, backups, retention, billing, quotas, or payment logic.
- Sandboxing, arbitrary code execution, crawler network policy, SSRF, or security boundaries.
- Production infrastructure, domains, or paid resources.
- Privacy, consent, export, or deletion behavior.

Automatic merge and deployment must remain disabled until Stages 1–6 pass their exit criteria and a separate security review and owner approval explicitly enable the release controller.

### Stage 8 — Continuous product and engineering evolution

Deliver:
- Periodic roadmap reconciliation based on verified product capabilities and user-visible quality.
- Arabic/Saudi language, search relevance, factual grounding, citation integrity, reliability, accessibility, and performance evaluations.
- Model/provider and SAQR Core research only when licensing, data provenance, compute, and cost are approved.
- Versioned quarterly objectives and measurable progress reports.

Exit criteria:
- Every claimed capability has current test or operational evidence.
- Roadmap priorities are traceable to user value, incidents, or measured quality gaps.
- The system reports uncertainty and blockers instead of inventing completion.

## Permanent operating loop

1. Read active charter, strategy, backlog, recent cycles, accepted memories, health, and evaluation results.
2. Reconcile verified repository and production state against the current stage.
3. Identify one highest-value task with evidence and measurable acceptance criteria.
4. Check dependencies, risk class, budget, allowed paths, and retry history.
5. Lease and execute one bounded task.
6. Run diff validation, full required tests, security checks, and independent verification.
7. Record exact commit, evidence, outcome, costs, and lessons.
8. Create a reviewable proposal or, only when Stage 7 is explicitly enabled, use the authorized release controller.
9. Verify deployed health and roll back on defined critical regressions.
10. Recompute the next action from persisted state and continue.

## Non-negotiable invariants

- No autonomous change to this charter's protected sections, permissions, secrets, workflow policy, branch protection, or release gates.
- No self-approval of engineering memory, code, or release decisions.
- No marking a task done without independently verified acceptance evidence.
- No production migration or infrastructure change without owner approval.
- No automatic merge/deploy by default.
- No unbounded loops, arbitrary shell access, unbounded network access, or uncontrolled spending.
- Every cycle is bounded, idempotent, auditable, resumable, and attributable.
- If required state, evidence, authorization, or verification is missing, stop safely and record the blocker.

## Current implementation status

The repository already contains parts of the foundation: private engineering-memory storage and APIs, a deterministic backlog planner, a bounded worker core, readiness checks, and a Gemini/GitHub draft-PR executor. These components do not yet constitute a continuously running CTO supervisor.

The following remain unverified or incomplete and must not be described as active capabilities:
- A durable phase-aware CTO supervisor and automatic gap-to-backlog generation.
- A production recurring worker trigger and operational recovery loop.
- Independent verification of agent-generated changes.
- Automatic merge/deployment release controller.
- Automatic rollback based on production health.
- Full self-improvement evaluation and experiment framework.

The schedule remains disabled until the required stages, security review, and owner approval are complete.
