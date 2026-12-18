# Engineering-memory read API PostgreSQL test

The GitHub Actions workflow runs the base engineering-memory migration and the read-API migration against a disposable PostgreSQL 17 service. It verifies that only service_role can execute the RPC, the response is scoped to the supplied owner, accepted memory is returned, proposed memory is excluded, and another owner's backlog/memory is not disclosed, and task dependency metadata is present for planner decisions.

The script requires an explicit disposable-database confirmation and rejects Supabase-hosted URLs. This is a PostgreSQL migration and database-function test, not a full Supabase Auth/PostgREST/Render deployment test. The HTTP route's bearer-token verification and server-only key handling are covered separately by the Node test suite and code review. It never uses production credentials or data.
