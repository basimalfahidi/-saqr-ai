# SAQR engineering-memory read API

The first API slice is intentionally read-only. The Render server verifies the user's Supabase bearer token with Supabase Auth, takes the owner UUID only from that verified response, then calls the saqr_engineering_get_state RPC with a server-only service-role credential.

## Endpoint

- GET /api/engineering/state
- Requires Authorization: Bearer <user access token>
- Returns the active strategy, backlog counts and up to 20 recent task summaries, 10 recent cycle records, and 20 accepted memory records.
- Draft/unreviewed memory is never returned.

## Enablement

Set SUPABASE_SERVICE_ROLE_KEY only in the Render service environment after the read RPC migration has been reviewed and applied to the intended Supabase project. Do not put this key in GitHub Actions, browser code, repository files, or user messages. If it is absent, the endpoint remains disabled and returns HTTP 503.

This PR does not apply the migration to Supabase, configure Render secrets, or deploy the service. The endpoint has no write operation. Future write APIs require separate review and tests.
