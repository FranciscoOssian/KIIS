# ReWeb — System Specification

## 1) System Role
ReWeb is a Python backend built using FastAPI, SQLAlchemy (asyncpg), and Uvicorn. Its purpose is to process web page URLs through a sequential parsing pipeline, persisting the results to a PostgreSQL instance equipped with the `pgvector` extension.

---

## 2) System Architecture & Project Layout

```
reweb/
├── app/
│   ├── main.py              # FastAPI app setup, exception handlers & rate limiting
│   ├── config.py            # Pydantic Settings loading env variables
│   ├── dependencies.py      # Bearer token auth validation & DB session provider
│   ├── api/                 # Endpoint routing layer
│   │   ├── restruct.py      # POST /restruct (ingestion orchestrator)
│   │   ├── documents.py     # GET /documents/{id} (retrieval)
│   │   └── health.py        # GET /health (public database sanity probe)
│   ├── models/              # Persistence entities (SQLAlchemy - reweb schema)
│   │   ├── base.py          # Scoped base model
│   │   ├── web_document.py  # Page data, JSONB metadata, tags, and tracking flags
│   │   └── web_document_embedding.py # Vector(384) pgvector column
│   ├── schemas/             # Pydantic models for request/response validation
│   │   └── documents.py
│   └── services/            # Pipeline service components
│       ├── pipeline.py      # Coordinates the 6-step flow
│       ├── fetcher.py       # Async HTTP client using httpx
│       ├── cleaner.py       # HTML stripper (BeautifulSoup4)
│       ├── llm_extractor.py # LLM client (OpenAI SDK wrapper for Qwen Flash)
│       ├── embedder.py      # Local BGE embedding model (SentenceTransformer)
│       ├── persistence.py   # Async DB operations (CRUD)
│       └── url_utils.py     # URL normalization & content hashing
```

---

## 3) Persistence Layer

All tables are created under the `reweb` database schema.

### 3.1 `reweb.web_documents`
Stores parsed and extracted data:
- `id` (UUID, PK)
- `url` (TEXT): The original link.
- `normalized_url` (TEXT, Indexed Unique): The canonical form.
- `content_hash` (VARCHAR(64)): SHA-256 hash of the output markdown.
- `title`, `markdown`, `summary` (TEXT)
- `document_type` (VARCHAR(50)): e.g. article, report, news.
- `categories` (ARRAY of TEXT): List of extracted tags.
- `language` (VARCHAR(10)): ISO language code.
- `published_at` (TIMESTAMPTZ)
- `source_domain` (VARCHAR(255))
- `metadata` (JSONB): Extensible field for author, reading time, entities, sentiment, etc.
- `extraction_version` (VARCHAR(20))
- `created_at`, `updated_at` (TIMESTAMPTZ)

### 3.2 `reweb.web_document_embeddings`
Stores embedding vectors:
- `id` (UUID, PK)
- `document_id` (UUID, FK, Cascade Delete): Link to the parent document.
- `model` (VARCHAR(100)): Model tag, e.g. `BAAI/bge-small-en-v1.5`.
- `dimensions` (INTEGER): `384`.
- `embedding` (vector(384)): Native pgvector column.
- `created_at` (TIMESTAMPTZ)

---

## 4) Ingestion Pipeline Execution Flow

For every request received on `POST /restruct`:

1. **Normalize**: Canonicalize the submitted URL.
2. **Deduplicate Check**: Look up the `normalized_url` in `reweb.web_documents`. If found, immediately bypass steps 3-6 and return the existing record (cached).
3. **Fetch**: Async download raw HTML via `httpx` using browser headers, redirects, and custom timeouts.
4. **Clean**: Beautify the raw HTML. Remove scripts, styles, forms, navigation containers, footers, sidebars. Format MathML tags to code markers containing LaTeX. Strip tracking anchors from remaining link attributes.
5. **Extract**: Send clean HTML to the OpenAI-compatible endpoint. Parse the JSON output containing structured markdown, summary, tags, and metadata.
6. **Embed**: Generate a 384-dimensional vector embedding of the generated markdown using `SentenceTransformer` locally.
7. **Save**: Persist the `WebDocument` and `WebDocumentEmbedding` to PostgreSQL in a single database transaction.

---

## 5) Integration & API Layer

### 5.1 Authentication
Modifying endpoints require Bearer authentication:
```http
Authorization: Bearer <token>
```
If the token does not match `REWEB_API_TOKEN` defined in the environment, the server rejects the request with `401 Unauthorized`.

### 5.2 Rate Limiting
FastAPI runs the `slowapi` middleware. It extracts the remote client IP address and enforces rate limiting (configured via `RATE_LIMIT` env variable, defaulting to `30/minute`) on the `/restruct` endpoint.
If exceeded, the client receives a `429 Too Many Requests` status code.
