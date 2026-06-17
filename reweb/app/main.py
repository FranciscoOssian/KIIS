"""ReWeb — Web document ingestion backend for KIIS.

Entry point: uvicorn app.main:app --reload
"""

import logging

from fastapi import FastAPI
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.restruct import limiter
from app.api.router import api_router

# ── Logging ───────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)

# ── App ───────────────────────────────────────────────────────────────

app = FastAPI(
    title="ReWeb",
    description=(
        "Web document ingestion backend for KIIS. "
        "Fetches web pages, cleans HTML, extracts structured markdown "
        "and metadata via LLM, generates embeddings, and stores results."
    ),
    version="0.1.0",
)

# ── Rate limiting ─────────────────────────────────────────────────────

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# ── Routes ────────────────────────────────────────────────────────────

app.include_router(api_router)
