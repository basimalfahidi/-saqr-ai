# SAQR-AI-1 crawler and search runtime

## Current components

- `url-policy.js`: URL shape and public IPv4/DNS policy.
- `robots.js`: bounded robots.txt parsing; most-specific user-agent group selection; Allow/Disallow wildcard and end-anchor matching; crawl-delay and sitemap extraction. Fetch errors fail closed.
- `fetcher.js`: HTTP(S) fetch with connection-time DNS pinning to a validated public IPv4 address, byte/time/redirect limits, identity encoding, same-origin crawl scope, per-host delay, robots checks on each redirect hop, basic HTML text/title/canonical/link extraction, and noindex handling.
- `engine/knowledge/pipeline.js`: Arabic-aware BM25 retrieval, chunking, source metadata and grounded context.
- `engine/storage/knowledge-store.js`: private atomic knowledge snapshots (0700 directory, 0600 file).
- `engine/runtime.js`: connects crawl, indexing, persistence and search.
- `scripts/saqr-engine.js`: local command-line entry point.

## Run locally

Requires Node.js 22.

```bash
npm ci
npm run saqr-engine -- stats
npm run saqr-engine -- crawl https://example.com 10
npm run saqr-engine -- search "عبارة البحث"
```

The default data directory is `~/.saqr-ai-1`, outside the public repository. Set `SAQR_DATA_DIR` to use another private directory. Start with a site you own or have permission to crawl. Crawling is restricted to the seed site's origin, obeys robots.txt, and has conservative page/depth/byte/time limits.

## Important current limitations

This is an early, bounded crawler and a working local search prototype, not a general web-scale search engine. It does not yet have a scheduler, global seed discovery, distributed queue, database-backed index, full HTML5 extraction, PDF/Office ingestion, JavaScript rendering, language detection, semantic embeddings, relevance evaluation corpus, user-facing search API, or production chat integration. The current CLI crawls one seed origin at a time. Do not run large crawls or bypass site access controls. A public Git repository is source control only; it is not a persistent runtime or private data store.
