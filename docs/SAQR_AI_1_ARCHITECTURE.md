# SAQR-AI-1 — Product and Engineering Plan

## Product identity

SAQR-AI-1 is the first-party search and AI platform inside the SAQR repository. The repository remains public. Do not commit secrets, user conversations, private datasets, model weights, or search-index snapshots.

## Product goal

Build a Saudi-Arabic-first assistant with four distinct capabilities:

1. **SAQR Search** — discover, ingest, index, rank, and cite public information.
2. **SAQR Chat / Core** — answer questions using conversation context and retrieved evidence; progressively develop SAQR-owned language models.
3. **SAQR Image** — generate and edit images using a model that can legally be self-hosted, subject to available GPU compute and its exact license.
4. **SAQR Lab** — evaluate quality, detect regressions, and propose safe improvements.

The long-term ambition is to compete with leading AI products. No benchmark superiority is claimed until measured on public, repeatable evaluations.

## Architecture boundaries

- GitHub is source control only. It is not the production runtime, database, or model host.
- Search indexing, user data, and model artifacts live in runtime storage/object storage, never in Git.
- Search is first-party: no hosted web-search provider is required for the SAQR crawler or ranking path.
- A language model and a search engine are different systems. SAQR Search can be built independently; SAQR Core requires datasets, training/evaluation code, and substantial accelerator compute.
- Image generation is a separate diffusion/generative-model workload and usually needs GPU memory.
- Existing provider-based chat remains isolated until a replacement SAQR-owned model passes quality, latency, safety, and reliability gates.

## Delivery sequence

### Stage 0 — Naming and safe workspace
- Package identity is `saqr-ai-1`.
- Continue on feature branches and draft pull requests.
- Keep the production `main` branch and live Render service untouched until explicit approval.

### Stage 1 — Search core and durable index
- Arabic normalization, inverted index, BM25 ranking, document lifecycle, and deterministic tests.
- Durable local snapshots with bounded size and atomic writes.
- Next: authenticated ingestion/search interfaces, schema versioning, backup/restore, and operational metrics.

### Stage 2 — Responsible web collection
- A bounded local crawler now supports public IPv4 DNS validation and connection pinning, robots.txt checks, same-origin crawling, redirect limits, content-type/size/time limits, basic HTML extraction, and noindex handling.
- It is an early prototype, not a full standards-compliant crawler or general web discovery system.
- Next: stronger parser coverage, canonical/deduplication rules, crawl observability, and more adversarial SSRF/redirect tests.
- Start with user-approved seed domains and small crawl limits. Never bypass logins, paywalls, access controls, or site restrictions.

### Stage 3 — Search quality
- Hybrid lexical + semantic retrieval, Arabic morphology/phrases, title boosts, freshness, duplicate clustering, reranking, and relevance test sets.
- Every answer that uses retrieved material should expose citations and distinguish evidence from model inference.

### Stage 4 — Assistant and model independence
- Add a retrieval-augmented answer pipeline with source-grounded responses.
- Build a training/evaluation pipeline for SAQR-owned models only when lawful datasets and GPU resources are available.
- Fine-tuning open-weight models is a research bridge, not the same as training a foundation model from zero.
- Do not remove the current provider fallback until SAQR-owned inference meets explicit release gates.

### Stage 5 — Image generation
- Evaluate self-hostable image models by output quality, Arabic prompt support, GPU requirements, license, commercial-use terms, and safety.
- Run image inference on a separate GPU worker. Do not promise unlimited free image generation.

### Stage 6 — Controlled self-improvement
- Collect opt-in feedback and anonymized evaluation examples with retention controls.
- Run regression, security, quality, and bias tests on proposed changes.
- The system may open a branch and draft PR with evidence; a human must approve merge and production deployment.

## Release gates

A stage is complete only when:
- Automated tests pass in CI.
- Security checks cover input validation, authentication, quotas, SSRF, file handling, and data retention as applicable.
- Benchmarks compare against a fixed baseline on Arabic and English test sets.
- Failures and limitations are documented.
- Deployment is reviewed separately and explicitly approved.

## Current verified status

- Arabic BM25 search and source-aware knowledge retrieval exist in the feature branch.
- Private local snapshot storage and a bounded same-origin crawler exist in the feature branch.
- The local CLI can crawl a small seed site, index extracted text, and search the local index.
- There is no public/authenticated search API, production chat integration, scheduler, distributed queue, general web discovery, full HTML5 parser, PDF/Office crawler ingestion, semantic embeddings, independent language model, or image-generation worker.
- Production deployment and durable hosted storage are not configured.
- The repository remains public; do not put private information or credentials in it.



### Native search and durable hosted storage
- The authenticated search page is served at `/engine-search`.
- `POST /api/engine/crawl` uses the existing SSRF-hardened crawler, same-origin limits, robots.txt policy, and a maximum of 10 pages per request.
- `POST /api/engine/search` searches the signed-in user's BM25 index and returns source citations.
- `POST /api/engine/snapshot` can restore a validated local snapshot into that user's hosted index.
- Hosted snapshots are persisted in the existing Supabase Postgres project in `public.saqr_engine_snapshots`, with RLS restricting each row to its owner. The hosted snapshot size is capped at 100 MB per account.
- This is durable per-account storage, not a shared global index or a web-scale search service. Production Render deployment remains unchanged until explicit approval.
