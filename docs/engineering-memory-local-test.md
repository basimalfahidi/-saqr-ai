# Free PostgreSQL test for the SAQR engineering-memory migration

This test uses a disposable local PostgreSQL 17 database. It does not connect to the production Supabase project and does not require a paid Supabase branch.

## Requirements

- Docker (or another disposable PostgreSQL 17 instance)
- PostgreSQL client `psql`
- Bash

## Start a throwaway database

```bash
docker run --rm --name saqr-memory-test \
  -e POSTGRES_PASSWORD=saqr-local-only \
  -p 55432:5432 -d postgres:17
```

Wait until PostgreSQL is ready, then run from the repository root:

```bash
DATABASE_URL='postgresql://postgres:saqr-local-only@localhost:55432/postgres' \
  bash scripts/test-engineering-memory-postgres.sh
```

The script bootstraps only the minimum Supabase-compatible roles and `auth.users` table needed by this migration, applies the migration, and checks:

- RLS is enabled on all four private tables and no browser-role policies exist.
- `anon` and `authenticated` have no table SELECT privilege or lease-function EXECUTE privilege.
- `service_role` has the intended table grants and wrapper EXECUTE privilege.
- The migration does not grant `USAGE` on the shared `private` schema.
- A worker can lease only the requested owner's task; blank worker IDs are ignored.
- Worker IDs are trimmed and lease duration is clamped to the 60-second minimum.
- Composite foreign keys reject cross-owner task references.
- A two-session test verifies that `FOR UPDATE SKIP LOCKED` skips a row held by another transaction and makes it leasable after the lock is released.

## Important boundaries

- The script requires `SAQR_DISPOSABLE_DATABASE=1` as an explicit confirmation and rejects Supabase-hosted URLs. Use only a disposable database; it applies DDL and creates test rows.
- This is a focused PostgreSQL compatibility/security test, not a full Supabase platform integration test. It does not emulate PostgREST, Supabase Auth JWT verification, backups, or production RLS behavior end-to-end.
- The concurrency check exercises PostgreSQL row locking directly; it is not a full Supabase/PostgREST concurrency test.
- It never reads or writes the production Supabase project.
- Stop and remove the local container when finished: `docker stop saqr-memory-test`.
