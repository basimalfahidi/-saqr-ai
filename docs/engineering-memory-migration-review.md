# Engineering memory migration review

This review accompanies `supabase/migrations/20261218180000_saqr_engineering_memory.sql`.

## Scope
Creates four backend-only tables in the private schema: versioned strategy, deduplicated backlog, cycle audit records, and curated engineering memory. Adds a single atomic task-lease function.

## Existing data protection
The migration does not alter or copy from `public.conversations`, `public.messages`, `public.saqr_user_data`, `public.saqr_engine_snapshots`, `public.saqr_engine_sources`, or `public.saqr_engine_chunks`. It does not drop or rewrite any existing object.

## Access model
- The private schema is not intended for browser exposure.
- RLS is enabled on all four tables and no policies are granted to `anon` or `authenticated`. Privilege revocation is scoped only to these four new tables; existing objects in a shared `private` schema are not modified.
- Table privileges are granted only to Supabase `service_role`. The public PostgREST wrapper is executable only by `service_role`; the private implementation function is not directly granted to it, and the migration does not broaden `USAGE` on the shared `private` schema.
- The service-role key must remain server-only and must never be added to GitHub Actions runner secrets or browser code.
- The agent runner currently has no database access; this migration alone does not add one.

## Concurrency and integrity
- A unique owner/fingerprint pair deduplicates backlog items.
- A unique owner/cycle key makes cycle creation idempotent.
- The lease function uses `FOR UPDATE SKIP LOCKED` to avoid two workers claiming the same ready task.
- Lease duration is clamped between 60 and 3600 seconds.
- Lease metadata is all-or-nothing: both owner and expiry exist only while status is `leased`; non-null worker IDs must also be non-blank.
- The lease function ignores calls with a null owner or blank worker ID, and trims worker IDs before storing them.
- JSON shape, risk/status enums, score bounds, and text sizes are constrained by the database.

## Required review before production
1. Confirm `private` is not included in Supabase exposed schemas.
2. Run this migration on a disposable Supabase project matching the current PostgreSQL version.
3. Test anonymous and authenticated denial for every table and function.
4. Test concurrent leasing with at least two transactions and confirm only one receives a task.
5. Review the `service_role` backend integration, audit logging, retention, and backup/restore plan.
6. Prepare and test rollback SQL.
7. Obtain explicit owner approval before applying to production.

## Rollback
On a disposable project only, rollback in dependency order: drop `public.saqr_engineering_lease_task(uuid,text,integer)`; drop `private.lease_saqr_engineering_task(uuid,text,integer)`; drop `private.saqr_engineering_memory`, `private.saqr_engineering_cycles`, `private.saqr_engineering_backlog`, and `private.saqr_engineering_strategy`; then drop the schema only if it is empty and was created solely for this feature. Do not drop a shared private schema.

## Current Render integration prerequisite

A read-only audit of the Render service environment-variable names found `SUPABASE_URL` and `SUPABASE_ANON_KEY`, but no `SUPABASE_SERVICE_ROLE_KEY`. Values were not read. The existing GitHub Actions runner must not receive a service-role key. Before backend persistence can be enabled, the owner must review the migration and add the service-role key only to the Render web service through its dashboard. The key must never be pasted into chat, committed to Git, exposed to browsers, or passed to GitHub Actions. The public PostgREST wrapper in this migration is executable only by `service_role`; the underlying data tables remain in `private`.
