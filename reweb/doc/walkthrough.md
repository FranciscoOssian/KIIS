# ReWeb — Operations Guide & Walkthrough

This guide provides practical instructions on how to run, consume, maintain, and deploy the ReWeb backend service.

---

## 1. Running Locally

To start the service in a development environment:

### 1.1 Create the Environment File
Create a `.env` file in the `reweb/` folder using the provided template:
```env
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/kiis
REWEB_API_TOKEN=your-secure-bearer-token
FIRECRAWL_API_KEY=your-firecrawl-api-key
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_EMBEDDING_MODEL=qwen3-embedding:0.6b
FETCH_TIMEOUT=15
EXTRACTION_VERSION=1.0.0
```

> **Firecrawl**: The `FIRECRAWL_API_KEY` is optional. If not set, the Firecrawl fallback is disabled and the service will only use direct HTTP fetching. When set, blocked or failed fetches will automatically fall back to Firecrawl.

### 1.2 Apply Database Migrations
Ensure your PostgreSQL instance is running and has the `pgvector` extension installed. Then, apply the migrations from the root `reweb/` folder:
```bash
# Make sure your virtual environment is active
source .venv/bin/activate

# Apply the migrations
alembic upgrade head
```

> **Note for new databases:** If you are running this on a completely fresh database (e.g., a new Neon instance) and encounter an `InvalidSchemaNameError: schema "reweb" does not exist`, you must create the schema and the vector extension manually before running migrations:
> ```sql
> CREATE SCHEMA IF NOT EXISTS reweb;
> CREATE EXTENSION IF NOT EXISTS vector;
> ```

### 1.3 Install Dependencies
```bash
pip install -e .
```

This installs all dependencies including `firecrawl-py`. If you encounter issues with firecrawl, ensure you have the latest version:
```bash
pip install firecrawl-py>=1.0
```

### 1.4 Start the Uvicorn Server
Run the ASGI server locally:
```bash
uvicorn app.main:app --reload --port 8000
```
- Access the auto-generated Swagger API documentation at: `http://localhost:8000/docs`
- Access the redoc documentation at: `http://localhost:8000/redoc`

---

## 2. Pipeline Architecture

### 2.1 Extraction Flow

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
 └── failure ──→ Firecrawl configured?
                      ├── yes ──→ Firecrawl scrape (HTML only) ──→ continue
                      └── no  ──→ 502 FetchError
 │
 ▼
Parse HTML once (BeautifulSoup → shared soup)
 │
 ├── Extract Metadata (<head> meta tags)
 │
 └── Extract Links (<a> tags, resolve relative URLs)
 │
 ▼
Trafilatura extract (output_format="html", favor_recall=True)
 │
 ▼
clean_html (normalize <img>/<graphic> tags, remove missing src)
 │
 ▼
Markdownify (ATX headings, autolinks, strip nav/footer/header)
 │
 ▼
Post-process (fix camelCase word spacing artifacts)
 │
 ▼
Reapply Links (text → [text](url), skipping existing markdown links)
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

### 2.2 Firecrawl Fallback

When a direct HTTP fetch fails (timeout, status error, network error) and `FIRECRAWL_API_KEY` is configured, the fetcher automatically retries via Firecrawl's scrape endpoint.

**Important**: Firecrawl returns only raw HTML (`formats=["html"]`). Firecrawl's own markdown output is **not used** — the HTML always flows through Trafilatura → cleaner → Markdownify for consistency.

**Free-tier rate limits** (respected by ReWeb's built-in rate limiter):
- 10 requests per minute (`FIRECRAWL_MAX_RPM`, default: 10)
- 2 concurrent requests (`FIRECRAWL_MAX_CONCURRENCY`, default: 2)

---

## 3. API Usage & Client Integration

### 3.1 API Endpoints

#### `GET /health`
Public health status check. It verifies database connectivity and returns a status JSON.
- **Request**: `GET /health`
- **Response**:
  ```json
  {
    "status": "ok",
    "database": "connected"
  }
  ```

#### `POST /restruct`
Authenticated ingestion endpoint. Converts a URL into structured data.
- **Headers**:
  - `Authorization: Bearer <your-secure-bearer-token>`
  - `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "url": "https://www.infomoney.com.br/mercados/petrobras-prio-e-mais"
  }
  ```
- **Response**:
  ```json
  {
    "cached": false,
    "document": {
      "id": "e4b2d55e-5fb5-48fa-8692-f046c825a2df",
      "url": "https://www.infomoney.com.br/mercados/petrobras-prio-e-mais",
      "normalized_url": "https://infomoney.com.br/mercados/petrobras-prio-e-mais",
      "content_hash": "a1b2c3d4e5f6g7h8...",
      "title": "Petrobras, Prio e mais: o que fazer...",
      "markdown": "# Petrobras, Prio e mais...",
      "summary": "Analistas discutem o futuro de Petrobras...",
      "document_type": "news",
      "categories": null,
      "language": "pt",
      "published_at": "2026-06-16T10:00:00Z",
      "source_domain": "infomoney.com.br",
      "metadata": {
        "author": "Fulano de Tal"
      },
      "extraction_version": "1.0.0",
      "created_at": "2026-06-16T13:00:00Z",
      "updated_at": "2026-06-16T13:00:00Z",
      "ttl": 3600.0,
      "last_checked_at": "2026-06-16T13:00:00Z",
      "expires_at": "2026-06-16T14:00:00Z",
      "embeddings": [
        {
          "id": "f5c3d66f-6gc6-49fb-9703-g057d936b3eg",
          "model": "qwen3-embedding:0.6b",
          "dimensions": 1024,
          "created_at": "2026-06-16T13:00:00Z"
        }
      ]
    }
  }
  ```

---

### 3.2 Client-Side Integration (e.g., KIIS Next.js server route)

To consume the ReWeb API from the KIIS Next.js frontend or backend services:

```typescript
// app/api/ingest/route.ts
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { url } = await request.json();
    
    const rewebUrl = process.env.REWEB_API_URL || 'http://localhost:8000';
    const rewebToken = process.env.REWEB_API_TOKEN;

    const response = await fetch(`${rewebUrl}/restruct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${rewebToken}`,
      },
      body: JSON.stringify({ url }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json({ error: `ReWeb error: ${errorText}` }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```

---

## 4. Maintenance & Customization

### 4.1 Changing Image Normalization Rules
The `clean_html()` function in `app/services/cleaner.py` normalizes `<img>` and `<graphic>` tags before Markdownify conversion:
1. Remove images without a `src` attribute.
2. Normalize to only keep `src` and `alt` attributes.
3. Convert `<graphic>` tags to `<img>`.

### 4.2 Adjusting Trafilatura Extraction
To change how Trafilatura extracts content:
1. Open `app/services/pipeline.py`.
2. Modify the `asyncio.to_thread(extract, ...)` call in Step 4. Key parameters:
   - `favor_recall=True`: Prefer completeness over precision.
   - `include_tables=True`: Preserve table content.
   - `include_images=True`: Preserve image references.
   - `include_comments=True`: Preserve HTML comments.
   - `output_format="html"`: Must remain `"html"` (the pipeline depends on it).

### 4.3 Modifying Markdown Conversion
Markdownify options are defined in `_MARKDOWNIFY_OPTS` in `app/services/pipeline.py`:
- `heading_style`: Heading format (`"ATX"` for `#` style).
- `bullets`: Unordered list marker (`"-"`).
- `newline_style`: Line break handling (`"BACKSLASH"` for `  \n`).
- `autolinks`: Auto-detect URLs and create links.
- `strip`: Tags to strip before conversion.

### 4.4 Configuring Firecrawl Fallback
- **Enable/disable**: Set `FIRECRAWL_API_KEY` in `.env`. If empty, the fallback is disabled.
- **Rate limits**: Adjust `FIRECRAWL_MAX_RPM` and `FIRECRAWL_MAX_CONCURRENCY` if you upgrade to a paid Firecrawl plan.
- **Behavior**: Firecrawl is only used when a direct fetch fails. It is never used as the primary fetcher.

### 4.5 TTL Configuration

The service uses an **adaptive TTL cache** for web documents:

- **Initial TTL**: 1 hour (set for new documents).
- **Content changed** (revalidation): TTL is halved (`ttl = max(ttl / 2, 15 min)`).
- **Content unchanged** (revalidation): TTL is doubled (`ttl = min(ttl * 2, 30 days)`).
- **Minimum TTL**: 15 minutes — prevents excessive re-fetching of volatile content.
- **Maximum TTL**: 30 days — prevents stale caches from persisting too long.

Key behavior:
- `expires_at = updated_at + ttl` — computed at response time, not persisted.
- `last_checked_at` is updated on every revalidation (even if content hasn't changed).
- `updated_at` only changes when content actually changes — this distinction allows the API consumer to know whether the document itself was modified.
- On revalidation with unchanged content, a targeted SQL `UPDATE` is used to avoid triggering `updated_at`.

### 4.6 Link Preservation

The pipeline includes a link preservation step that recovers `<a>` links stripped by Trafilatura:

- **Extraction**: Before Trafilatura runs, all `<a href="...">` tags are extracted from the raw HTML using BeautifulSoup. Relative URLs are resolved to absolute using `urllib.parse.urljoin` with the page URL as base.
- **Reapplication**: After markdown conversion and camelCase post-processing, the extracted links are reapplied as `[text](url)` markdown syntax. Existing markdown links (preserved by markdownify) are protected via placeholder substitution — link text already inside `[...](...)` is never double-wrapped.
- **Known limitation**: If the same text appears multiple times, only the first unlinked occurrence is replaced. If an earlier occurrence corresponds to a different link, the replacement is misplaced. This is inherent to text-based matching.
- **When skipped**: If Trafilatura returns no content (`None`), the link extraction and reapplication steps are both skipped entirely.
- **Implementation**: `app/services/link_preserver.py` exposes `extract_links(html, base_url, soup=None)` and `reapply_links(markdown, links)`.

The shared BeautifulSoup parse (step 4 of the pipeline diagram) avoids parsing the HTML twice — the same soup object feeds both metadata extraction and link extraction.

### 4.7 Switching Embedding Models
- **Embedding Model**: Embeddings are generated by the Ollama server via `app/services/embedder.py` using the model in `OLLAMA_EMBEDDING_MODEL` (default `qwen3-embedding:0.6b`, 1024 dims). To switch models:
  1. Open `.env` and set `OLLAMA_EMBEDDING_MODEL=<new-model>` (and `OLLAMA_BASE_URL` if Ollama is remote).
  2. Ensure the model is available: `ollama pull <new-model>`.
  3. If the new model has a different vector dimension, update `_EMBEDDING_DIMENSIONS` in `app/services/embedder.py` and create an Alembic migration to resize `reweb.web_document_embeddings.embedding`.

---

## 5. Production Deployment

### 5.1 Deployment Requirements
ReWeb is stateless, meaning you can scale container instances behind a load balancer. The only requirements are:
- **Shared DB Access**: Network access to the PostgreSQL database with the `vector` extension.
- **Ollama Server**: Network access to an Ollama server with the embedding model pulled (`ollama pull qwen3-embedding:0.6b`). No local model files are needed — ReWeb only makes HTTP requests to Ollama.

### 5.2 Configuration Checklist
In production, ensure these environment variables are set:
- `DATABASE_URL`: Production connection string (typically managed by cloud providers, using `postgresql+asyncpg://...`).
- `REWEB_API_TOKEN`: A long, randomly generated secure token (e.g. `openssl rand -hex 32`).
- `FIRECRAWL_API_KEY`: Your Firecrawl API key if you want fallback support (optional).
- `OLLAMA_BASE_URL`: Base URL of the Ollama server (default `http://localhost:11434`).
- `OLLAMA_EMBEDDING_MODEL`: Embedding model tag (default `qwen3-embedding:0.6b`).
- `RATE_LIMIT`: Adjusted depending on client request volume (e.g. `100/minute`).

### 5.3 Containerization (Dockerfile)
To package ReWeb into a Docker container, use a multi-stage or simple Dockerfile:

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies (build-essential for compiling pgvector/LXML if needed)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy pyproject and install dependencies
COPY pyproject.toml .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir .

# Copy application source code
COPY app/ app/
COPY alembic/ alembic/
COPY alembic.ini alembic.ini

# Pre-pull the Ollama embedding model (optional; can also be pulled at runtime)
RUN pip install ollama && ollama pull qwen3-embedding:0.6b || true

EXPOSE 8000

# Run database migrations and start application
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
```
This Dockerfile keeps the image slim — the embedding model lives on the Ollama server, not in the ReWeb container.
