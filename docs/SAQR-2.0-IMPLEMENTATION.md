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

## Current status
- Development branch created.
- Supabase schema and environment template are being added.
- No Supabase project credentials have been supplied, so authentication and database connectivity cannot be activated yet.
- Payments remain out of scope until the user requests them.
- External image, search, and voice providers have not been selected or configured yet.
