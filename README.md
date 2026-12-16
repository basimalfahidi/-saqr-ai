# SAQR-AI-1

SAQR-AI-1 is the SAQR-owned search and AI platform under active development. It is designed as a Saudi-Arabic-first system with separate search, assistant, image-generation, and controlled-improvement components.

**Status:** early engineering prototype. It is not yet a web-scale search engine, a standalone foundation model, or an image-generation service.

## Current prototype

The feature branch includes Arabic BM25 search, source-aware knowledge retrieval, private local snapshots, a bounded same-origin web crawler, robots.txt handling, and a local CLI. It is not connected to the production chat API or a public search endpoint.

See [the architecture and delivery plan](docs/SAQR_AI_1_ARCHITECTURE.md), [crawler notes](engine/crawler/README.md), and [knowledge core notes](engine/knowledge/README.md).

## Existing application

The current web app and provider-based chat service remain in place. They have not been replaced by an independent SAQR model.

## Development

- Requires Node.js 22.
- Install dependencies with `npm install`.
- Run the project checks with `npm test`.
- Run the local engine with `npm run saqr-engine -- help`.

## Safety

Do not commit API keys, user data, search snapshots, private corpora, or model weights. GitHub stores source code; runtime compute and persistent storage must be provisioned separately. Start crawling with sites you own or have permission to crawl.


### Native search and persistent knowledge
- Open `/engine-search` to use the authenticated Arabic search page.
- `POST /api/engine/crawl` crawls a public same-origin site with SSRF protections, robots.txt checks, and a maximum of 10 pages per request.
- `POST /api/engine/search` returns ranked BM25 results with source URLs and citations.
- `POST /api/engine/snapshot` accepts a validated knowledge snapshot for the signed-in user's private index.
- Hosted snapshots are stored in Supabase Postgres, keyed by authenticated user ID and protected by row-level security. The hosted snapshot limit is 100 MB per account; local CLI snapshots remain on disk outside GitHub.
- This is a private per-account knowledge index, not yet a shared global web index. It does not replace the existing live-search provider or production chat.
