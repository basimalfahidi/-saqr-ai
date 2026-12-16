# SAQR ENGINE X — Capability Core (MVP)

This directory adds a modular capability runtime alongside the existing SAQR search and knowledge engine. It does not replace the current chat provider, crawler, index, storage, or production API.

## Design

- **Registry:** stable capability IDs, domain, description, version, input/output schema metadata, safety tags, dependencies, bounded resource limits, and enabled state.
- **Runtime:** explicit capability lookup, JSON-only inputs and outputs, payload limits, per-domain policy, execution deadlines, structured errors, and counters.
- **Built-ins:** deterministic Arabic text normalization/tokenization, word counting, keyword extraction, Jaccard text similarity, and bounded numeric aggregation.
- **Extension model:** add a capability by registering a handler and complete metadata. No eval, dynamic imports, shell execution, filesystem access, network access, or implicit model calls are provided.

## Current implemented capabilities

| ID | Domain | Purpose |
|---|---|---|
| text.normalize-arabic | language | Arabic text normalization |
| text.tokenize | language | Arabic/English tokenization |
| text.word-count | language | Count indexed words |
| text.extract-keywords | language | Frequency-based keyword extraction |
| text.similarity-jaccard | language | Lexical similarity score |
| data.sum | data | Sum bounded numeric arrays |
| data.average | data | Arithmetic mean |
| data.min-max | data | Minimum and maximum |

These are eight implemented deterministic capabilities, not ten thousand completed features. The registry is designed to grow through tested modules rather than placeholder names.

## Run

- npm run engine-x-test
- npm run saqr-engine -- help

## Safety and release boundary

The runtime accepts JSON data only and enforces payload/time limits. Capability handlers are trusted application code and must remain pure or explicitly declare their controlled dependencies. The timeout bounds the caller's wait and signals cancellation; a handler must honor signal to stop its own work. This MVP is not yet connected to the public chat route or user accounts. Merge and production deployment require a separate review and approval.
