# SAQR Engineering Memory and Autonomous Backlog Design

## Status

Design proposal only. This document does not create tables, run migrations, change Supabase, or grant the agent new permissions.

## Design goals

- Persist engineering state across isolated GitHub Actions runs.
- Keep SAQR's engineering memory separate from end-user conversations, files, and knowledge-search snapshots.
- Make planning reproducible: every proposed task has a source, rationale, priority, acceptance criteria, and risk.
- Make cycles auditable and idempotent; a failed cycle must not silently mark work complete.
- Use least privilege and owner-only access. Never store credentials, access tokens, personal data, or raw secret-bearing logs.

## Existing storage boundaries

- `SupabaseSnapshotStore` stores each authenticated user's native knowledge snapshot and uses that user's access token and ID.
- Workspace files and `saqr_user_data` are user-scoped product data.
- These stores must not be repurposed for the autonomous operator's private engineering state.
- The coding runner is currently stateless between runs and receives one task through workflow dispatch.

## Proposed logical records

### 1. `saqr_engineering_strategy`

One active, versioned strategy document for the SAQR owner.

Fields:
- `id` UUID primary key; singleton enforced for the operator.
- `owner_user_id` UUID foreign key to `auth.users`.
- `version` positive integer, unique per owner.
- `goals` JSONB array of measurable product goals.
- `non_goals` JSONB array.
- `risk_policy` JSONB object with immutable safety boundaries.
- `status` active or archived.
- `created_at`, `updated_at`.

Strategy changes are explicit, versioned, and reviewed. The agent may propose a new version but cannot approve or activate it.

### 2. `saqr_engineering_backlog`

Deduplicated candidate work items.

Fields:
- `id` UUID primary key; `owner_user_id` UUID.
- `fingerprint` text, unique per owner, derived from normalized scope and intent.
- `title`, `problem`, `rationale` bounded text.
- `acceptance_criteria` JSONB array.
- `allowed_paths` JSONB array; never grants access beyond the repository policy.
- `risk_level` enum-like check: low, medium, high, critical.
- `priority_score` numeric constrained to 0..100; planner score is advisory.
- `status` proposed, ready, leased, in_progress, blocked, proposed_pr, done, rejected.
- `source_cycle_id` nullable UUID; `depends_on` JSONB array of task IDs.
- `lease_owner`, `lease_expires_at`, `attempt_count`, `last_error_code`.
- `created_at`, `updated_at`.

A unique fingerprint prevents repeated backlog entries. The database, not the model, enforces status and score constraints.

### 3. `saqr_engineering_cycles`

Append-oriented record of every planner/execution cycle.

Fields:
- `id` UUID primary key; `owner_user_id` UUID.
- `cycle_key` unique idempotency key per owner.
- `task_id` nullable UUID.
- `mode` audit, plan, execute, verify.
- `status` started, succeeded, no_op, failed, blocked, timed_out.
- `plan_summary`, `result_summary` bounded text.
- `changed_paths` JSONB array.
- `test_evidence` JSONB with command identifiers, exit codes, and run URLs only.
- `pr_url`, `commit_sha`, `failure_code`.
- `started_at`, `finished_at`, `duration_ms`.

Cycle evidence is append-only from the agent's perspective. Corrections are separate events/records; the agent cannot erase a failed cycle.

### 4. `saqr_engineering_memory`

Small, curated, searchable facts derived from reviewed repository state and completed cycles.

Fields:
- `id` UUID primary key; `owner_user_id` UUID.
- `kind` decision, architecture, repository_map, known_issue, failed_approach, lesson, risk.
- `subject` bounded text; `content` bounded text.
- `source_cycle_id` nullable UUID; `source_pr_url` nullable text.
- `confidence` numeric 0..1; `tags` JSONB array.
- `supersedes_id` nullable UUID; `review_status` proposed, accepted, rejected.
- `created_at`, `reviewed_at`.

The agent can propose memories. Only accepted records are fed into future planning. New facts supersede old facts instead of silently rewriting history.

## Security and database controls

1. Use a dedicated operator identity/claim in Supabase Auth app_metadata, or a server-only database role. Do not rely only on a client-supplied owner UUID.
2. Enforce owner-only RLS on every table. Browser clients receive no write permissions to engineering tables.
3. The GitHub Actions runner must not receive Supabase service-role credentials. Prefer a narrow backend API that authenticates the operator and validates each operation.
4. Never expose engineering tables through public views or anonymous policies.
5. Use strict JSON shape, text-length, enum, foreign-key, and numeric constraints.
6. Keep secrets, raw prompts containing credentials, user conversations, and raw logs out of memory.
7. Store only redacted test evidence and links/SHAs; retrieve detailed logs on demand with appropriate access.
8. Apply retention limits to cycle logs and cap memory size; archive rather than delete audit evidence.
9. No schema migration is executed until the owner reviews the SQL, RLS tests, rollback plan, and backup/restore procedure.

## Transactional cycle protocol

1. Backend creates a cycle using an idempotency key.
2. Planner reads active strategy, accepted memory, open backlog, recent outcomes, and current repository health.
3. A database transaction leases exactly one ready task using row locking and a short expiry. Concurrent cycles cannot claim the same task.
4. Planner writes a task contract: scope, allowed paths, acceptance criteria, risk, test plan, and rollback note.
5. Runner executes in an isolated branch with the existing allowlist and fixed validation tools.
6. Backend records verification evidence and PR URL. A task becomes `proposed_pr`, not `done`, when a draft PR is opened.
7. Only a reviewed/merged outcome can mark the task done. Failed tasks become blocked or ready with a bounded retry count.
8. Repeated failures, lease expiry loops, budget exhaustion, or policy violations trigger a circuit breaker and stop new execution cycles.

## Minimal API surface

- `GET /internal/engineering/state`: read active strategy, accepted memories, and bounded backlog.
- `POST /internal/engineering/cycles`: create idempotent cycle.
- `POST /internal/engineering/backlog/lease`: atomically lease one eligible task.
- `POST /internal/engineering/cycles/:id/events`: append plan, verification, and outcome events.
- `POST /internal/engineering/memory/proposals`: submit a memory proposal for review.

All endpoints require operator authentication, strict schemas, rate limits, and audit events. No generic SQL or arbitrary RPC endpoint is exposed.

## Rollout sequence

1. Review this design and select the operator identity/RLS approach.
2. Add SQL migration files and RLS integration tests to the repository only.
3. Review migration and rollback SQL; run tests against a disposable Supabase project.
4. Obtain explicit approval before applying migrations to the production project.
5. Add backend-only read/write APIs with narrow contracts.
6. Start in read-only audit mode; then enable backlog proposals; then one-task draft-PR cycles.
7. Keep schedules disabled until concurrency, idempotency, retention, alerting, and circuit-breaker tests pass.

## Acceptance criteria

- A user cannot read or modify another user's engineering records.
- A normal authenticated user cannot access operator records.
- Two simultaneous cycle requests cannot lease the same task.
- Replaying a cycle idempotency key does not duplicate a cycle or PR proposal.
- Failed verification never marks a task done.
- Unreviewed memory is never used as trusted planning context.
- No agent credential grants direct service-role or production migration access.
- Existing user conversation, workspace, and knowledge-search data remains unchanged.
