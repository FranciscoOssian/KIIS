# KIIS Embedding Service — Product Specification

## Purpose

Provide a lightweight, local embedding generation API for KIIS services that need text-to-vector conversion for semantic search and RAG (Retrieval-Augmented Generation).

The service runs BGE (BAAI/bge-small-en-v1.5) via sentence-transformers, exposing a single `POST /embed` endpoint. It is designed to be:

- **Local**: runs on the same machine, no external API calls for embedding generation.
- **Optional**: all consumers handle connection errors gracefully.
- **Shared**: uses the same model and token as the ReWeb service for consistency.

## Consumers

- **KIIS WebApp chat**: generates embeddings for user messages to enable semantic retrieval of historical chat context.
- **ReWeb** (via its own embedder module): generates embeddings for web documents during ingestion; uses the same model directly (not via this service).
