# SAQR GitHub draft executor

The authenticated `POST /api/engineering/run` endpoint runs one owner-scoped engineering cycle using the persisted planner and lease APIs. The server derives the owner from the verified Supabase bearer token; callers cannot select another owner or provide arbitrary code.

The executor accepts low-risk tasks only, asks Gemini for a bounded JSON file proposal, and permits changes only under `docs/`, `engine/search/`, and four explicitly listed relevance/evidence source and test files. It rejects workflow, script, package, server, authentication, secret, migration, and deployment paths. It creates a branch and a **draft** pull request in `basimalfahidi/-saqr-ai`; it never merges or deploys.

GitHub Actions checks run after PR creation. The cycle records CI as `pending` and local tests as `not_run`; the executor never claims that tests passed. A human must review the PR and its actual CI results.

Required server-only environment variables: `GEMINI_API_KEY` and `SAQR_AGENT_GITHUB_TOKEN`. The token must have only the repository permissions required to read the base branch, create a branch, write permitted contents, and open a pull request. It is never returned to clients.

This endpoint is on-demand only. No schedule, cron, background worker, automatic merge, or automatic deployment is enabled by this change.