# SAQR AI Security Notes

## Server-side protections
- AI chat, live search, image generation, task planning, and workspace creation require a valid Supabase access token verified against Supabase Auth.
- Conversation reads are filtered by the authenticated user ID; message reads and writes also verify ownership of the parent conversation.
- Workspace files use unpredictable workspace IDs and high-entropy capability tokens, expire after inactivity, and are stored with restrictive file permissions.
- Uploads have size, extension, MIME, and file-signature checks where supported.
- API responses use no-store, nosniff, frame-denial, and referrer-policy headers.
- API secrets must remain in Render environment variables; never commit service-role keys or provider API keys.

## Required operator checks
1. In Supabase, confirm Row Level Security is enabled on profiles, conversations, and messages, and policies restrict every row to auth.uid() = user_id (profiles use id = auth.uid()).
2. Keep the Supabase service-role key out of the browser and repository. The app should use only the publishable/anon key in the client.
3. Enable MFA for the GitHub, Render, and Supabase owner accounts; use unique passwords and recovery codes stored securely.
4. Protect the GitHub default branch with pull-request review/status checks where available.
5. Review Render logs and Supabase Auth logs for unexpected activity. Rotate any key that was ever committed or shared.
6. Re-test signed-out and signed-in access after every deployment.

## Limitations
These controls reduce common risks but do not guarantee immunity from attacks. Rate limits currently use in-memory counters and should be moved to a shared store before scaling to multiple server instances. A security review and dependency updates are ongoing maintenance tasks.
