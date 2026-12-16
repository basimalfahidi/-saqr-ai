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


### Native search interface
- Open `/engine-search` to use the SAQR-AI-1 Arabic index search page.
- `POST /api/engine/search` is authenticated and returns ranked BM25 results with source URLs and citations.
- The API reads the same local knowledge snapshot used by the crawler/CLI. Set `SAQR_DATA_DIR` to a persistent directory before enabling it on a hosted server; without it, the endpoint deliberately returns `503` instead of silently using ephemeral storage.
- This endpoint searches already indexed content only. It does not crawl the web or replace the existing live-search provider.
