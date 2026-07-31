# ReWeb

Web document ingestion backend for [KIIS](../doc/prod-spec.md). Fetches web pages, cleans HTML, uses an LLM to extract structured markdown and metadata, generates embeddings via Ollama, and stores everything in PostgreSQL.

## Architecture

```
POST /restruct { url }
    │
    ▼
Normalize URL ──→ Already exists? ──→ Return cached document
    │ (no)
    ▼
Fetch HTML (httpx)
    ▼
Clean HTML (BeautifulSoup)
    ▼
LLM Extraction (OpenAI-compatible SDK → Qwen Flash)
    ▼
Embedding Generation (Ollama API → qwen3-embedding:0.6b)
    ▼
Persist to PostgreSQL (reweb schema)
    ▼
Return structured document
```

## Quick Start

### 1. Install dependencies

```bash
cd reweb
pip install -e .
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your actual values:
#   DATABASE_URL, REWEB_API_TOKEN, LLM_API_KEY
```

### 3. Set up the database

Requires PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension.

```bash
# Run migrations
alembic upgrade head
```

### 4. Start the server

```bash
uvicorn app.main:app --reload --port 8000
```

## API

### `GET /health`
Public health check with database connectivity probe.

### `POST /restruct`
Requires `Authorization: Bearer <token>`.

```bash
curl -X POST http://localhost:8000/restruct \
  -H "Authorization: Bearer your-token" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/article"}'
```

Returns `{ "document": { ... }, "cached": false }`.

If the URL was already processed, returns the existing document with `"cached": true`.

### `GET /documents/{id}`
Requires `Authorization: Bearer <token>`.

```bash
curl http://localhost:8000/documents/<uuid> \
  -H "Authorization: Bearer your-token"
```

## Database Schema

All tables live in the `reweb` PostgreSQL schema to coexist with KIIS tables.

- `reweb.web_documents` — structured web page data with dedup via `normalized_url` and `content_hash`
- `reweb.web_document_embeddings` — embedding vectors stored in pgvector `vector(1024)` column (qwen3-embedding:0.6b)

## Configuration

All settings are loaded from environment variables (or `.env` file):

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://localhost:5432/kiis` | PostgreSQL connection string |
| `REWEB_API_TOKEN` | `change-me` | Bearer token for API authentication |
| `LLM_API_KEY` | — | API key for the LLM provider |
| `LLM_BASE_URL` | Alibaba Cloud Qwen endpoint | OpenAI-compatible base URL |
| `LLM_MODEL` | `qwen-plus` | Model name |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama server URL |
| `OLLAMA_EMBEDDING_MODEL` | `qwen3-embedding:0.6b` | Embedding model name |
| `FETCH_TIMEOUT` | `15` | HTTP fetch timeout in seconds |
| `EXTRACTION_VERSION` | `1.0.0` | Pipeline version tag |
| `RATE_LIMIT` | `30/minute` | Rate limit per IP |

## Project Structure

```
reweb/
├── app/
│   ├── main.py              # FastAPI entry point
│   ├── config.py             # Pydantic settings
│   ├── dependencies.py       # Auth + DB session injection
│   ├── api/                  # Route handlers
│   │   ├── restruct.py       # POST /restruct
│   │   ├── documents.py      # GET /documents/{id}
│   │   └── health.py         # GET /health
│   ├── models/               # SQLAlchemy models (reweb schema)
│   │   ├── base.py
│   │   ├── web_document.py
│   │   └── web_document_embedding.py
│   ├── schemas/              # Pydantic request/response schemas
│   │   └── documents.py
│   ├── services/             # Business logic
│   │   ├── pipeline.py       # Orchestrates the full flow
│   │   ├── fetcher.py        # Async HTML fetching
│   │   ├── cleaner.py        # HTML cleaning
│   │   ├── llm_extractor.py  # LLM markdown extraction
│   │   ├── embedder.py       # Ollama embedding generation
│   │   ├── persistence.py    # Database CRUD
│   │   └── url_utils.py      # URL normalization + hashing
│   └── db/
│       └── session.py        # Async SQLAlchemy engine
├── alembic/                  # Database migrations
├── pyproject.toml
└── .env.example
```
