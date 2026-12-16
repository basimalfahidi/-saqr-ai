# SAQR Native Engine — Architecture and Delivery Plan

## Product objective

Build a first-party search and retrieval engine owned by SAQR. Its source code, tests, configuration, and release history live in this repository. It must not depend on an external search provider for its core indexing or retrieval logic.

## Architecture

- **Tokenizer:** Arabic-aware normalization and token extraction.
- **Indexer:** inverted index mapping terms to documents and term frequencies.
- **Ranker:** BM25 baseline with deterministic scoring.
- **Storage:** versioned durable snapshots, introduced after the in-memory core is validated.
- **Crawler:** a separate bounded subsystem; it must respect robots.txt, per-host rate limits, content limits, URL safety, and crawl budgets.
- **API:** authenticated endpoint integrated only after storage and crawler contracts are tested.
- **Evaluation:** fixed Arabic/Saudi query sets, relevance judgments, ranking metrics, and regression tests.
- **Improvement loop:** collect privacy-safe aggregate evaluation signals, propose code changes in a feature branch, run tests, and require human approval before merge and production deployment.

## Independence boundaries

The engine's own tokenizer, index, ranking, crawl policy, storage format, and tests are SAQR-owned code. The crawler will retrieve public pages from their publishers; this is data acquisition, not a search-provider API dependency. Hosting, bandwidth, storage, and compute remain operational requirements. GitHub is source control, not a continuously running server.

The native search engine is separate from a foundation language model. Building this engine does not by itself make SAQR a GPT-class conversational model. SAQR Core model research remains a separate long-term track.

## Delivery stages

- M1: deterministic local search core.
- M2: durable index storage and recovery.
- M3: safe, polite web crawler and parser.
- M4: Arabic relevance ranking and deduplication.
- M5: authenticated SAQR API integration and source citations.
- M6: monitored self-improvement proposals and controlled releases.

## Acceptance gates

Each milestone requires unit tests, integration tests, security review, and a written statement of what is and is not operational. Do not route production search traffic to the new engine until it has a durable index, safe crawler, tested API, and rollback path.
