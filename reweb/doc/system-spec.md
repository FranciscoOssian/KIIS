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
│   │   └── web_document_embedding.py # Vector(1024) pgvector column (qwen3-embedding:0.6b)
│   ├── schemas/             # Pydantic models for request/response validation
│   │   └── documents.py
│   └── services/            # Pipeline service components
│       ├── pipeline.py      # Coordinates the extraction flow
│       ├── fetcher.py       # Async HTTP client (httpx) + Firecrawl fallback
│       ├── cleaner.py       # Image tag normalization (BeautifulSoup4)
│       ├── embedder.py      # Ollama embedding generation via HTTP API
│       ├── link_preserver.py # Link extraction & reapplication (BeautifulSoup4)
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
- `ttl` (INTERVAL, default `'1 hour'`): Time-to-live — how long the cached content is considered valid.
- `last_checked_at` (TIMESTAMPTZ, nullable): Last time the URL was actually fetched and checked.
- `created_at`, `updated_at` (TIMESTAMPTZ)

### 3.2 `reweb.web_document_embeddings`
Stores embedding vectors:
- `id` (UUID, PK)
- `document_id` (UUID, FK, Cascade Delete): Link to the parent document.
- `model` (VARCHAR(100)): Model tag, e.g. `qwen3-embedding:0.6b`.
- `dimensions` (INTEGER): `1024`.
- `embedding` (vector(1024)): Native pgvector column.
- `created_at` (TIMESTAMPTZ)

---

## 4) Ingestion Pipeline Execution Flow

The extraction pipeline converts a raw URL into structured, clean markdown with metadata and an embedding vector.

For every request received on `POST /restruct`:

1. **Normalize**: Canonicalize the submitted URL (strip tracking params, lowercase host, remove fragments).
2. **Cache Check**: Look up the `normalized_url` in `reweb.web_documents`.
   - If **not found**: proceed to step 3 (full ingestion).
   - If **found and still valid** (`now <= updated_at + ttl`): immediately bypass steps 3-12 and return the existing record (`cached=True`).
   - If **found but expired** (`now > updated_at + ttl`): proceed to revalidation (steps 3-12, then content comparison and TTL adaptation).
3. **Fetch HTML**: Async download of raw HTML.
   - **Primary path**: Direct `httpx` request with browser-like headers, redirects, and configurable timeout.
   - **Fallback path**: If the direct fetch fails (timeout, HTTP error, network error) **and** a `FIRECRAWL_API_KEY` is configured, the fetcher falls back to Firecrawl's scrape endpoint requesting only raw HTML. The HTML obtained via Firecrawl continues through the exact same pipeline — it is never converted to markdown by Firecrawl itself, ensuring output consistency.
4. **Parse HTML once**: Parse the raw HTML with BeautifulSoup (`lxml`) into a shared soup object. This single parse is reused for both metadata extraction and link extraction, avoiding redundant work.
5. **Extract Metadata**: Parse HTML `<head>` tags (og:title, og:description, article:published_time, etc.) using BeautifulSoup (via the shared soup from step 4).
6. **Trafilatura (deterministic content extraction)**: Extract the main content from raw HTML using Trafilatura with `output_format="html"`, `favor_recall=True`, and support for comments, tables, and images. Trafilatura does not export markdown directly — it returns either plain `innerText` or cleaned HTML. We use the HTML output. Note: Trafilatura may strip `<a>` links it considers non-content (e.g., navigation links); these are preserved by the link extraction in step 4 and reapplied in step 10.
7. **Clean HTML**: Normalize image tags — remove images without `src`, strip all attributes except `src` and `alt`, and normalize `<graphic>` tags to `<img>`. This uses BeautifulSoup's `prettify()` for consistent formatting.
8. **Markdownify (HTML → Markdown)**: Convert the cleaned HTML to Markdown using Markdownify with ATX headings, dash bullets, autolinks, backslash newlines, and stripping of `script/style/nav/footer/header/button` tags.
9. **Post-processing**: Fix word-spacing artifacts where camelCase words get glued together by Trafilatura (e.g. `wordSpacing` → `word Spacing`) using `re.sub(r'([a-z])([A-Z])', r'\1 \2', ...)`.
10. **Reapply links** (if `extracted_html` is non-empty): Take the links extracted in step 4 and reapply them into the markdown as `[text](url)` syntax. Existing markdown links (preserved by markdownify) are protected via placeholder substitution — only link text not already inside `[...](...)` is replaced. This step is skipped when Trafilatura returns no content.
11. **Embed**: Generate a 1024-dimensional vector embedding of the final markdown via Ollama API (`qwen3-embedding:0.6b`).
12. **Save**: Persist the `WebDocument` and `WebDocumentEmbedding` to PostgreSQL in a single database transaction.
13. **Content Comparison & TTL Adaptation** (revalidation only):
    - If content hash **changed**: `ttl = max(ttl / 2, 15min)`, update all fields and regenerate embedding.
    - If content hash **unchanged**: `ttl = min(ttl * 2, 30d)`, update only `ttl` and `last_checked_at` (keeps `updated_at` unchanged).

### 4.1 Pipeline Diagram

```
URL
 │
 ▼
Normalize URL ──→ Cache check (ttl?)
                      ├── válido ──→ return existing (cached=True)
                      └── expirado/novo ──→ Fetch HTML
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
Parse HTML once (BeautifulSoup → shared soup)
 │
 ├── Extract Metadata (<head> tags) ──┐
 │                                    │
 └── Extract Links (<a> tags) ────────┤  (same soup object)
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
Reapply Links (text → [text](url) via placeholder-protected regex)
 │
 ▼
Generate Ollama embedding (qwen3-embedding:0.6b)
 │
 ▼
Persist (PostgreSQL)
 │
 ▼
[revalidation only] Compare hash → adapt TTL
```

---

### 4.2 Adaptive TTL

The TTL adapts automatically based on content stability:

| Scenario | TTL Change |
|---|---|
| New document | `_DEFAULT_TTL` = 1 hour |
| Content changed (revalidation) | `ttl = max(ttl / 2, 15 min)` |
| Content unchanged (revalidation) | `ttl = min(ttl * 2, 30 days)` |

- **Minimum TTL**: 15 minutes — prevents excessive fetch frequency.
- **Maximum TTL**: 30 days — prevents stale caches from lingering indefinitely.
- `last_checked_at` is updated on every revalidation, regardless of content change.
- `updated_at` only changes when content actually changes (ORM `onupdate`).
- On revalidation with unchanged content, a targeted `UPDATE` is used to avoid triggering `updated_at`.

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
