# SAQR Native Search Engine

This is the first isolated implementation of a search engine owned by the SAQR repository. It is intentionally independent of Gemini, Claude, SearXNG, and other search APIs.

## Current prototype

- Arabic-aware normalization and tokenization.
- In-memory inverted index.
- BM25 relevance ranking.
- Document add, update, remove, export, and import.
- Deterministic tests with no external API keys or paid services.

## Honest current limits

This first milestone searches documents that SAQR has already ingested. It does **not** crawl the public web yet, and its in-memory index is lost when the process stops unless a caller persists the exported snapshot. It must not be described as a complete web search engine.

## Planned milestones

1. **M1 — Search core:** tokenizer, inverted index, BM25 ranking, deterministic tests. (This prototype.)
2. **M2 — Durable index:** versioned storage adapter, atomic snapshots, recovery tests, and storage quotas.
3. **M3 — Safe crawler:** URL validation, robots.txt handling, per-host politeness, bounded concurrency, content-type and size limits, SSRF protections, deduplication, and crawl budgets.
4. **M4 — Arabic ranking:** title and phrase boosts, freshness signals, language detection, duplicate clustering, and relevance evaluation sets.
5. **M5 — SAQR integration:** authenticated search API, citations/provenance, monitoring, and gradual rollout behind a feature flag.
6. **M6 — Controlled self-improvement:** offline evaluation, regression tests, proposed ranking changes in separate branches, and human approval before merge/deploy.

## Safety and independence

- No external search provider is called by this module.
- Search results must retain source URLs and crawl timestamps when web crawling is added.
- Crawling must respect robots.txt, site terms, rate limits, and applicable law.
- Never store credentials or private user content in the Git repository.
- GitHub stores source code and change history; it is not the live compute host or a suitable large search-index database.
