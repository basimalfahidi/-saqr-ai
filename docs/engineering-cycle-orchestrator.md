# SAQR engineering cycle orchestrator

## What this adds
- A deterministic, read-only CTO planning layer over the private engineering-memory read API.
- An authenticated `GET /api/engineering/plan` endpoint. The owner ID always comes from the verified Supabase bearer token; callers cannot choose another owner.
- A plan summary with eligible, blocked, proposed, and human-review tasks, the highest-priority eligible task, latest cycle, and accepted-memory count.
- Defensive handling for malformed records, duplicate/missing task IDs, invalid dependencies, and out-of-range priority scores.

## Safety boundary
This stage does not lease tasks, write cycle records, edit repository files, call GitHub, merge pull requests, deploy, or schedule work. The response explicitly reports `execution_enabled: false` and `writes_performed: false`.

The endpoint remains unavailable until the reviewed engineering-memory migrations are applied to the target database and `SUPABASE_SERVICE_ROLE_KEY` is configured server-side in Render. Neither action is performed by this change. The service-role key is never sent to the browser, GitHub Actions, or the coding-agent runner.

## API
`GET /api/engineering/plan` requires the same authenticated bearer token as the existing engineering state endpoint and plans only the authenticated owner's data.

## Validation
Run `npm run engineering-memory-planner-test`, `npm run engineering-memory-orchestrator-test`, then `npm test`.

## Next gated stage
After production migration review and server-only credential setup, implement task leasing and cycle writes as separate transactional APIs with owner-isolation, idempotency, concurrency, and failure-recovery tests on disposable PostgreSQL. Only after that should a bounded worker be connected. Scheduled execution remains disabled.


## Transactional cycle and task APIs
This follow-up adds backend-only RPCs and authenticated server routes for:
- Starting an idempotent cycle record.
- Leasing a specific task only after the server re-runs the planner; PostgreSQL rechecks ownership and completed dependencies under a row lock. Expired leases can be reclaimed, attempts increment on each claim, and five failed/expired attempts trip a human-review circuit breaker.
- Finishing a leased task into `ready`, `blocked`, or `proposed_pr`. The autonomous API cannot mark work `done`.
- Finishing a cycle with bounded paths, test evidence, PR metadata, and duration.
- Proposing engineering memories. New memories are always `proposed`, never automatically accepted. Paths and tags are bounded and type-checked in both the API client and SQL.

Routes:
- `POST /api/engineering/cycles/start`
- `POST /api/engineering/tasks/lease`
- `POST /api/engineering/tasks/finish`
- `POST /api/engineering/cycles/finish`
- `POST /api/engineering/memory/propose`

All routes verify the Supabase user session and derive the owner ID from that session. The service-role key stays on the server. RPC execution is granted only to service_role; browser roles cannot call the functions or query the private tables.

The new PostgreSQL 17 workflow tests idempotency, task dependency gating, owner isolation, lease release, cycle completion, and proposed-only memory. It uses a disposable database and never targets production.

## Not activated
These APIs are infrastructure for a future bounded worker; they do not start an autonomous worker themselves. No production migration, Render secret, worker service, GitHub secret, or schedule is changed. A worker must be separately deployed and enabled after security review.
