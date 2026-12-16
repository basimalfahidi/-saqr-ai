# SAQR Knowledge Core

A first-party retrieval layer for SAQR-AI-1. It chunks source text, indexes chunks using the native Arabic-aware BM25 search index, returns source-attributed results, and builds bounded evidence context for an AI answer pipeline.

## Current capabilities
- Add, replace, and remove named knowledge sources.
- Split long text into overlapping chunks while preferring sentence/paragraph boundaries.
- Index each chunk with the native SAQR search index.
- Retrieve ranked results with source title, URL, snippet, score, and citation.
- Build a bounded evidence context that tells the answer model not to invent unsupported claims.
- Export/import a versioned in-memory snapshot.

## Important limits
- This module does not fetch the web, parse HTML/PDF/Office files, or persist data by itself.
- It is a retrieval foundation, not a trained language model.
- It is not yet connected to public API routes or the production chat flow.
- Snapshot persistence and authenticated per-user knowledge spaces must be integrated before deployment.
- Search quality still needs Arabic relevance datasets, semantic embeddings, hybrid ranking, and benchmarks.

The next engineering stage is the safe crawler + HTML extraction + robots policy, then authenticated ingestion and retrieval-augmented chat integration.
