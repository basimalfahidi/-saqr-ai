# SAQR-AI-1

SAQR-AI-1 is the SAQR-owned search and AI platform under active development. It is designed as a Saudi-Arabic-first system with separate search, assistant, image-generation, and controlled-improvement components.

**Status:** early engineering prototype. It is not yet a public-web search engine, a standalone foundation model, or an image-generation service.

See [the architecture and delivery plan](docs/SAQR_AI_1_ARCHITECTURE.md) for the staged roadmap and current limitations.

## Existing application

The current web app and chat service remain in place while the independent SAQR components are developed on feature branches. Provider-based chat has not yet been replaced.

## Development

- Requires Node.js 22.
- Install dependencies with `npm install`.
- Run the project checks with `npm test`.

## Safety

Do not commit API keys, user data, search snapshots, private corpora, or model weights. GitHub stores source code; runtime compute and persistent storage must be provisioned separately.
\n\n## SAQR-AI-1 knowledge core (in development)\n\nThe feature branch now includes a source-aware retrieval prototype that chunks documents, indexes them with SAQR's Arabic-aware BM25 engine, returns source-linked evidence, and assembles bounded context for a future grounded assistant. It is not yet connected to live web crawling, authenticated user ingestion, or the production chat API. See [the knowledge core notes](engine/knowledge/README.md) and [platform architecture](docs/SAQR_AI_1_ARCHITECTURE.md).\n