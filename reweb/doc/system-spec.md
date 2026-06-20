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
│   │   └── health.py        # GET /health (public database sanity probe)
│   ├── models/              # Persistence entities (SQLAlchemy - reweb schema)
│   │   ├── base.py          # Scoped base model
│   │   ├── web_document.py  # Page data, JSONB metadata, tags, and tracking flags
│   │   └── web_document_embedding.py # Vector(384) pgvector column
│   ├── schemas/             # Pydantic models for request/response validation
│   │   └── documents.py
│   └── services/            # Pipeline service components
│       ├── pipeline.py      # Coordinates the extraction flow
│       ├── fetcher.py       # Async HTTP client (httpx) + Firecrawl fallback
│       ├── cleaner.py       # Image tag normalization (BeautifulSoup4)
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

The extraction pipeline converts a raw URL into structured, clean markdown with metadata and an embedding vector.

For every request received on `POST /restruct`:

1. **Normalize**: Canonicalize the submitted URL (strip tracking params, lowercase host, remove fragments).
2. **Deduplicate Check**: Look up the `normalized_url` in `reweb.web_documents`. If found, immediately bypass steps 3-9 and return the existing record (cached).
3. **Fetch HTML**: Async download of raw HTML.
   - **Primary path**: Direct `httpx` request with browser-like headers, redirects, and configurable timeout.
   - **Fallback path**: If the direct fetch fails (timeout, HTTP error, network error) **and** a `FIRECRAWL_API_KEY` is configured, the fetcher falls back to Firecrawl's scrape endpoint requesting only raw HTML. The HTML obtained via Firecrawl continues through the exact same pipeline — it is never converted to markdown by Firecrawl itself, ensuring output consistency.
4. **Extract Metadata**: Parse HTML `<head>` tags (og:title, og:description, article:published_time, etc.) using BeautifulSoup.
5. **Trafilatura (deterministic content extraction)**: Extract the main content from raw HTML using Trafilatura with `output_format="html"`, `favor_recall=True`, and support for comments, tables, and images. Trafilatura does not export markdown directly — it returns either plain `innerText` or cleaned HTML. We use the HTML output.
6. **Clean HTML**: Normalize image tags — remove images without `src`, strip all attributes except `src` and `alt`, and normalize `<graphic>` tags to `<img>`. This uses BeautifulSoup's `prettify()` for consistent formatting.
7. **Markdownify (HTML → Markdown)**: Convert the cleaned HTML to Markdown using Markdownify with ATX headings, dash bullets, autolinks, backslash newlines, and stripping of `script/style/nav/footer/header/button` tags.
8. **Post-processing**: Fix word-spacing artifacts where camelCase words get glued together by Trafilatura (e.g. `wordSpacing` → `word Spacing`) using `re.sub(r'([a-z])([A-Z])', r'\1 \2', ...)`.
9. **Embed**: Generate a 384-dimensional vector embedding of the final markdown using `SentenceTransformer` (BGE-small) locally.
10. **Save**: Persist the `WebDocument` and `WebDocumentEmbedding` to PostgreSQL in a single database transaction.

### 4.1 Pipeline Diagram

```
URL
 │
 ▼
Normalize URL ──→ Dedup check ──→ (cached? return existing)
 │
 ▼
Fetch HTML (httpx)
 │
 ├── success ──→ continue
 │
 └── failure ──→ Firecrawl fallback configured?
                     ├── yes ──→ Fetch HTML via Firecrawl ──→ continue
                     └── no  ──→ FetchError raised
 │
 ▼
Extract Metadata (BeautifulSoup → <head> tags)
 │
 ▼
Trafilatura extract (output_format="html", favor_recall=True)
 │
 ▼
clean_html (normalize <img>/<graphic> tags)
 │
 ▼
Markdownify (HTML → Markdown, ATX headings, autolinks)
 │
 ▼
Post-process (fix camelCase word spacing)
 │
 ▼
Generate BGE embedding
 │
 ▼
Persist (PostgreSQL)
```

---

## 5) Firecrawl Fallback

### 5.1 Motivation
ReWeb does not operate rotating proxies or advanced retry infrastructure. In scenarios where direct fetching fails — rate limiting/bot blocking by the target site, or pages that require JavaScript rendering — the Firecrawl fallback ensures the pipeline can still retrieve content.

### 5.2 Architecture
- Firecrawl is invoked **only when the primary httpx fetch fails** and `FIRECRAWL_API_KEY` is set.
- Only the `formats=["html"]` parameter is used — Firecrawl's own markdown output is **never used**, because it would bypass the Trafilatura → clean_html → Markdownify pipeline, producing inconsistent output.
- The HTML returned by Firecrawl flows through the exact same pipeline as directly-fetched HTML.

### 5.3 Rate Limiting (Free Tier)
Firecrawl's free tier imposes:
- **10 requests per minute**
- **2 concurrent requests**

ReWeb enforces these limits via:
- **Token-bucket rate limiter**: Tracks request timestamps; if the 1-minute window is full, the next request blocks until the oldest timestamp expires.
- **Asyncio Semaphore**: Caps concurrency at 2 simultaneous Firecrawl requests.

These are configured via `FIRECRAWL_MAX_RPM` and `FIRECRAWL_MAX_CONCURRENCY` environment variables (defaults: 10 and 2).

### 5.4 Fallback Priority
1. **High priority**: Blocks due to rate limiting / bot detection by target sites (most common for news sources).
2. **Low priority**: Pages requiring JavaScript rendering (less critical since news sites generally use SSR for SEO).

---

## 6) Integration & API Layer

### 6.1 Authentication
Modifying endpoints require Bearer authentication:
```http
Authorization: Bearer <token>
```
If the token does not match `REWEB_API_TOKEN` defined in the environment, the server rejects the request with `401 Unauthorized`.

### 6.2 Rate Limiting
FastAPI runs the `slowapi` middleware. It extracts the remote client IP address and enforces rate limiting (configured via `RATE_LIMIT` env variable, defaulting to `30/minute`) on the `/restruct` endpoint.
If exceeded, the client receives a `429 Too Many Requests` status code.
