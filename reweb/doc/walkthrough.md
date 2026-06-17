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
LLM_API_KEY=your-llm-provider-key
LLM_BASE_URL=https://dashscope-intl.aliyuncs.com/compatible-mode/v1
LLM_MODEL=qwen-plus
EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
```

### 1.2 Apply Database Migrations
Ensure your PostgreSQL instance is running and has the `pgvector` extension installed. Then, apply the migrations from the root `reweb/` folder:
```bash
# Make sure your virtual environment is active
source .venv/bin/activate

# Apply the migrations
alembic upgrade head
```

> **Note for new databases:** If you are running this on a completely fresh database (e.g., a new Neon instance) and encounter an `InvalidSchemaNameError: schema "reweb" does not exist`, Alembic is failing to create its version table because the schema folder doesn't exist yet. You must create the schema and the vector extension manually before running migrations:
> ```sql
> CREATE SCHEMA IF NOT EXISTS reweb;
> CREATE EXTENSION IF NOT EXISTS vector;
> ```
> You can run these commands via your database's SQL editor (like Neon's SQL Console).


### 1.3 Start the Uvicorn Server
Run the ASGI server locally:
```bash
uvicorn app.main:app --reload --port 8000
```
- Access the auto-generated Swagger API documentation at: `http://localhost:8000/docs`
- Access the redoc documentation at: `http://localhost:8000/redoc`

---

## 2. API Usage & Client Integration

### 2.1 API Endpoints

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
      "categories": ["Petróleo", "Ações", "Bolsa"],
      "language": "pt",
      "published_at": "2026-06-16T10:00:00Z",
      "source_domain": "infomoney.com.br",
      "metadata": {
        "author": "Fulano de Tal",
        "sentiment": "neutral"
      },
      "extraction_version": "1.0.0",
      "created_at": "2026-06-16T13:00:00Z",
      "updated_at": "2026-06-16T13:00:00Z",
      "embeddings": [
        {
          "id": "f5c3d66f-6gc6-49fb-9703-g057d936b3eg",
          "model": "BAAI/bge-small-en-v1.5",
          "dimensions": 384,
          "created_at": "2026-06-16T13:00:00Z"
        }
      ]
    }
  }
  ```

#### `GET /documents/{id}`
Retrieve a previously ingested web document by its UUID.
- **Headers**: `Authorization: Bearer <your-secure-bearer-token>`
- **Response**: Returns the standard `WebDocumentResponse` JSON.

---

### 2.2 Client-Side Integration (e.g., KIIS Next.js server route)

To consume the ReWeb API from the KIIS Next.js frontend or backend services, perform an HTTP POST request. Example inside a Next.js Server Action or API Route:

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

## 3. Maintenance & Customization

### 3.1 Changing HTML Cleaning Rules
If header/footer content starts leaking, or if a website blocks parser formatting:
1. Open `app/services/cleaner.py`.
2. To discard new tags completely, add them to the `_NOISE_TAGS` list.
3. To alter which attributes are allowed, modify the `_ALLOWED_ATTRS` dictionary.
4. If you need to add custom processing steps, append them inside the `clean_html()` function.

### 3.2 Modifying LLM Metadata Extraction
To extract new structured metadata variables (e.g., stock ticker codes, estimated reading time, or regulatory agency tags):
1. Open `app/services/llm_extractor.py`.
2. Update `_SYSTEM_PROMPT` to instruct the LLM to output the new keys inside the JSON structure.
3. Modify the `LLMExtractionResult` dataclass to hold the new fields.
4. Update `_parse_llm_response()` to extract these new properties from the JSON returned by the model.
5. In `app/services/pipeline.py`, map these variables into the database saving routine (`persistence.save_document`).
6. If the new fields should be dedicated columns (instead of just sitting inside the `metadata` JSONB block), edit the `WebDocument` class in `app/models/web_document.py`, generate a new database migration via `alembic`, and update the Pydantic schemas in `app/schemas/documents.py`.

### 3.3 Switching LLM & Embedding Models
- **LLM Model**: Modify `LLM_MODEL`, `LLM_BASE_URL` and `LLM_API_KEY` in the `.env` file. The application code uses the standard OpenAI SDK interface and will automatically adapt.
- **Embedding Model**: If you decide to transition from BGE Small (384 dims) to a larger model (e.g. `BAAI/bge-large-en-v1.5` with 1024 dims):
  1. Open `.env` and set `EMBEDDING_MODEL=BAAI/bge-large-en-v1.5`.
  2. Open `app/config.py` and update `embedding_dimensions` to `1024`.
  3. Create an Alembic migration to update the vector dimension size in `reweb.web_document_embeddings` (since the database constraint must match).

---

## 4. Production Deployment

### 4.1 Deployment Requirements
ReWeb is stateless, meaning you can scale container instances behind a load balancer. The only requirements are:
- **Shared DB Access**: Network access to the PostgreSQL database with the `vector` extension.
- **Local Cache**: Since `SentenceTransformer` loads the embedding model from Hugging Face on startup, the machine needs write access to its local directory (usually `~/.cache/huggingface/hub`) or have the model pre-downloaded during build.

### 4.2 Configuration Checklist
In production, ensure these environment variables are set:
- `DATABASE_URL`: Production connection string (typically managed by cloud providers, using `postgresql+asyncpg://...`).
- `REWEB_API_TOKEN`: A long, randomly generated secure token (e.g. `openssl rand -hex 32`).
- `LLM_API_KEY`: Production API key.
- `RATE_LIMIT`: Adjusted depending on client request volume (e.g. `100/minute`).

### 4.3 Containerization (Dockerfile)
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

# Pre-download the Hugging Face embedding model during build to speed up container startup
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('BAAI/bge-small-en-v1.5')"

EXPOSE 8000

# Run database migrations and start application
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
```
This Dockerfile pre-downloads the model during the image build phase, ensuring fast container cold-starts and allowing execution in environments without internet access to Hugging Face.
