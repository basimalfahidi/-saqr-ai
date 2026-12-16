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
- Image generation is a separate diffusion/generative-model workload and usually needs GPU memory. Do not pretend the web app server can generate high-quality images without suitable compute.
- Existing provider-based chat remains isolated until a replacement SAQR-owned model passes quality, latency, safety, and reliability gates.

## Delivery sequence

### Stage 0 — Naming and safe workspace
- Package identity is `saqr-ai-1`.
- Continue on feature branches and draft pull requests.
- Keep the production `main` branch and live Render service untouched until explicit approval.

### Stage 1 — Search core and durable index
- Arabic normalization, inverted index, BM25 ranking, document lifecycle, and deterministic tests.
- Durable snapshots with bounded size and atomic writes.
- Next: authenticated ingestion/search interfaces, schema versioning, backup/restore, and operational metrics.

### Stage 2 — Responsible web collection
- Crawler with strict public-URL validation, DNS/IP protections against SSRF, robots.txt and noindex handling, per-host rate limits, crawl budgets, content-type/size/time limits, redirect validation, deduplication, and provenance.
- Start with user-approved seed domains and small crawl limits.
- Never bypass logins, paywalls, access controls, or site restrictions. Respect applicable law and source terms.
- Store canonical URL, title, extracted text, fetched-at time, content hash, and source attribution for every indexed page.

### Stage 3 — Search quality
- Hybrid lexical + semantic retrieval, Arabic morphology/phrases, title boosts, freshness, duplicate clustering, reranking, and relevance test sets.
- Every answer that uses retrieved material should expose citations and distinguish evidence from model inference.

### Stage 4 — Assistant and model independence
- Add a retrieval-augmented answer pipeline with source-grounded responses.
- Build a training/evaluation pipeline for SAQR-owned models only when lawful datasets and GPU resources are available.
- Start with fine-tuning/adaptation of permissively licensed open-weight models as a research bridge; this is not the same as training a foundation model from zero.
- Do not remove the current provider fallback until SAQR-owned inference meets explicit release gates.

### Stage 5 — Image generation
- Evaluate self-hostable image models by output quality, Arabic prompt support, GPU requirements, license, commercial-use terms, and safety.
- Run image inference on a separate GPU worker; keep large model weights out of Git and the web process.
- No promise of unlimited free image generation: GPU compute and storage have real costs.

### Stage 6 — Controlled self-improvement
- Collect opt-in feedback and anonymized evaluation examples with retention controls.
- Run regression, security, quality, and bias tests on proposed changes.
- The system may open a branch and draft PR with evidence; a human must approve merge and production deployment.
- Never let a model rewrite production code, secrets, safety rules, or its own release gates autonomously.

## Release gates

A stage is complete only when:
- Automated tests pass in CI.
- Security checks cover input validation, authentication, quotas, SSRF, file handling, and data retention as applicable.
- Benchmarks compare against a fixed baseline on Arabic and English test sets.
- Failures and limitations are documented.
- Deployment is reviewed separately and explicitly approved.

## Current verified status

- Native search prototype exists on the `feat/saqr-native-engine` line.
- Private filesystem snapshot adapter exists on `feat/saqr-private-storage`.
- These changes are proposed in draft PRs #67 and #68; neither is merged into `main`.
- A first-party knowledge retrieval module now exists in the feature branch, but it is not yet connected to authenticated ingestion routes or the production chat path.\n- The crawler, first-party web fetcher, robots parser, production index integration, independent language model, and image-generation worker are not implemented yet.
- The repository remains public; do not put private information or credentials in it.
