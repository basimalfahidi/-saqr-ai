# SAQR bounded engineering worker core

This module connects the persisted planner and cycle APIs to an injected, bounded executor. It deliberately does not create a daemon, schedule jobs, call Gemini, access GitHub, or run shell commands itself.

## Contract
- Load owner-scoped state, run the deterministic planner, and create an idempotent cycle.
- If no task is eligible, record a no-op cycle and stop.
- Lease only the exact planner-selected task; PostgreSQL rechecks ownership, dependencies, lease state, and retry limits.
- Pass the task, strategy, accepted memories, and fixed execution limits to an injected executor.
- Accept only ready, blocked, or proposed_pr outcomes. Record test evidence and bounded changed paths.
- On exceptions, attempt to block the task and close the cycle as failed.
- The executor must independently enforce path allowlists, diff checks, full tests, and draft-only PR creation.

## Activation remains off
No Render worker or cron service is created. No GitHub schedule is enabled. Production Supabase migrations and the server-only service-role credential remain prerequisites and require separate approval. The web service is the only Render service currently present. This module is infrastructure, not proof of a running autonomous agent.
