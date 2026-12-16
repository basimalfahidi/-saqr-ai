# SAQR AI — Known Issues and Due-Diligence Risks

**Last reviewed:** 2026-12-16  
**Evidence sources:** main branch README and source, Render service configuration/deploy logs, Supabase project advisor output. This list must be updated as issues are verified and resolved.

| Priority | Finding | Evidence / impact | Required action |
|---|---|---|---|
| Critical | No subscription/payment implementation | README explicitly says payments and subscriptions are not enabled | Treat as not included; implement only with a chosen provider and legal/commercial requirements |
| Resolved in this branch | In-memory daily usage limit | Replaced with Supabase atomic per-user daily quota RPCs, RLS and persistent UTC-day counters; database table/policies/functions verified | Await app deployment and authenticated end-to-end smoke test |
| High | Dependency audit warnings | Render build logs on 2026-12-16 report 10 vulnerabilities: 6 moderate and 4 high | Run fresh npm audit, identify affected packages, patch without force-upgrading breaking majors, re-test |
| High | Leaked-password protection disabled | Supabase security advisor warning | Enable in Supabase Auth settings and verify behavior |
| High | Provider quota failures | Render logs show Gemini grounded-search 429 responses | Define quota handling, user-facing fallbacks, provider billing/limits, and cost monitoring |
| Medium | Production runs on Render free plan | Service metadata reports free plan and one instance | Evaluate reliability and cold starts; disclose plan limits to buyer |
| Medium | Public GitHub repository | Repository metadata reports public visibility | Review IP disclosure strategy; decide whether to make private before broader buyer outreach |
| Medium | No subscription/paid-account lifecycle | Current README and UI source do not establish an end-to-end billing workflow | Do not advertise paid plans as working |
| Medium | Model ownership distinction | Production app calls Gemini; optional Claude integration exists | Clearly disclose that model APIs and quotas are third-party and not transferred |
| Medium | Experimental SAQR Core PR | PR #52 explicitly says scaffold only, not production-integrated and not trained from scratch | Keep separate from production claims; independently test before considering merge |
| Medium | Production health endpoint not independently verified here | Render deployment status is live, but direct endpoint retrieval was unavailable in this audit | Verify /api/health from a browser or authenticated monitoring check |

## Remediation rule

Close a finding only after a reproducible test, configuration evidence, or provider confirmation is attached to the relevant pull request or release record.
