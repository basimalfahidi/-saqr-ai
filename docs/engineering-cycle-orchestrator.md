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
