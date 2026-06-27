# KIIS Embedding Service — Walkthrough

## Setup

```bash
cd embedding
python3 -m venv .venv
source .venv/bin/activate
pip install -e .
```

## Configuration

Create `embedding/.env`:

```bash
echo 'API_TOKEN=cf3a29bcabb3c45f736d76f736113a56d65fe8093d5daed35908d29dbbd30131' > .env
```

The token should match `REWEB_API_TOKEN` from the webapp's `.env`.

## Run

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

The model (`BAAI/bge-small-en-v1.5`, ~30MB) is downloaded automatically on the first request.

## Verify

```bash
# Health check
curl http://localhost:8001/health

# Generate embedding
curl -X POST http://localhost:8001/embed \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer cf3a29bcabb3c45f736d76f736113a56d65fe8093d5daed35908d29dbbd30131" \
  -d '{"text":"What is the revenue growth of AAPL?"}'
```

Expected response:
```json
{
  "embedding": [0.012, -0.034, ...],
  "model": "BAAI/bge-small-en-v1.5",
  "dimensions": 384
}
```

## Integration with Webapp

The webapp's chat system uses this service for RAG. Configure via `EMBEDDING_URL` env var:

```
EMBEDDING_URL=http://localhost:8001
```

If the service is unreachable, the chat falls back to recent messages + LLM summarization without semantic retrieval.
