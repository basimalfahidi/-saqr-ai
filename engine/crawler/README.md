# Crawler foundations

This directory contains policy components for a future polite web crawler.

- `url-policy.js` validates candidate URLs and rejects private/reserved IPv4 destinations during DNS checks.
- `robots.js` parses bounded robots.txt files, selects the most specific matching user-agent group, evaluates Allow/Disallow rules (including wildcard and end-anchor patterns), and extracts crawl-delay and sitemap declarations.
- Robots fetch errors and invalid responses fail closed: the origin is not crawled.

These are policy foundations, **not a live crawler**. A production fetcher still needs connection-time DNS pinning/rebinding protection, redirect-by-redirect URL and robots checks, per-host rate/concurrency limits, bounded decompression and response sizes, timeouts, content-type validation, HTML extraction, canonical/noindex handling, deduplication, and provenance. Robots rules are not authorization to ignore copyright, terms, or privacy constraints.
