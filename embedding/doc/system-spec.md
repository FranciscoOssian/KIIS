# KIIS Embedding Service — System Specification

## Architecture

A single-process FastAPI application with lazy-loaded sentence-transformers model.

```
HTTP request → FastAPI → embedder.generate_embedding() → response
                            └─ asyncio.to_thread()
                               └─ SentenceTransformer.encode()
```

The model is loaded on the first request and cached at module level. CPU-bound inference runs in a thread pool to avoid blocking the async event loop.

## API

### `GET /health`

Health check. No authentication required.

```json
{ "status": "ok" }
```

### `POST /embed`

Generate an embedding vector for the given text.

**Request:**
```json
{ "text": "string to embed" }
```

**Response:**
```json
{
  "embedding": [0.012, -0.034, ...],
  "model": "BAAI/bge-small-en-v1.5",
  "dimensions": 384
}
```

**Authentication:** Bearer token (same as `REWEB_API_TOKEN`).

**Errors:**
- `401` — invalid or missing token.
- `422` — empty text body.

## Configuration

Loaded from `embedding/.env`:

| Variable | Default | Description |
|---|---|---|
| `EMBEDDING_MODEL` | `BAAI/bge-small-en-v1.5` | Sentence-transformers model name |
| `API_TOKEN` | `change-me` | Bearer token for `/embed` |
| `HOST` | `0.0.0.0` | Bind address |
| `PORT` | `8001` | Bind port |

## Resilience

- Model loading errors return `500` with a descriptive message.
- Empty text returns `422`.
- Invalid tokens return `401`.
- The service has no database dependency and no external network calls.
