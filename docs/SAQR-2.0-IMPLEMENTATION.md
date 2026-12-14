# SAQR AI 2.0 — Implementation plan

## Approved decisions
- Supabase is the selected authentication and database platform.
- Payments are deferred. No checkout, billing, or paid-plan enforcement will be enabled in this phase.
- The agent must show a proposed diff and wait for explicit user approval before applying any file change or deployment.
- Saudi Arabic (ar-SA) is the only default conversation and voice locale.
- Preserve the existing Gemini chat service while adding capabilities incrementally.

## Safety checkpoint
Development is taking place on `saqr-v2-development`, branched from the current `main`. The production branch is not changed by this foundation commit. Return to `main` to restore the current deployed source state.

## Delivery phases
1. **Foundation:** Supabase schema, environment-variable template, and integration notes.
2. **Authentication and sync:** email/password, Google and Apple OAuth configuration, session validation on the server, conversation/message sync, and user preferences.
3. **Core UI:** refine the current black-and-white responsive interface, right-side collapsible navigation, account/settings surfaces, and Saudi-only language behavior.
4. **AI tools:** image generation, web search, Word/PDF handling, speech output and conversational voice, and document/presentation exports. Each provider requires a configured API key and must be tested before being marked available.
5. **Agent workflow:** plan -> proposed changes/diff -> explicit approval -> isolated execution/tests -> approval before deployment. No autonomous destructive changes or publishing.
6. **Quality and release:** security review, mobile/PWA checks, health checks, and deployment validation.

## Current status — 2026-12-14
- Development branch: `saqr-v2-development`; production `main` remains unchanged.
- Supabase project URL and public publishable key are configured in the browser client. No service-role key is stored in the repository.
- Email/password sign-up, sign-in, session persistence, and sign-out UI are implemented against Supabase Auth.
- Google and Apple OAuth entry points are present; each provider still requires its provider credentials and enablement in the Supabase dashboard.
- The database schema includes profiles, user preferences, conversations, and messages with row-level security. Conversation synchronization from the browser is not implemented yet.
- Server verifies Supabase access tokens through the Auth user endpoint and exposes authenticated account, conversation-list/create, and message-list/insert APIs. Requests use the user's JWT and Supabase RLS; no service-role key is required for these routes.
- The signed-in browser syncs local conversations to Supabase after a completed assistant response and pulls remote conversations on sign-in. The Gemini chat quota is still IP-based rather than account-based, and the sync currently stores message text only (not file contents or full council metadata).
- Payments remain deferred. Plus/Pro plans are display-only and no checkout or billing is enabled.
- Image generation, live web search, Word processing, speech/voice, and document/presentation generation remain unavailable until their providers and tests are completed.
- The login UI and source files have been inspected on GitHub, but a full browser/mobile runtime test has not yet been performed. No production deployment has been made.
