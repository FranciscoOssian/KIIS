"""Pydantic schemas for API request/response validation."""

import uuid
from datetime import datetime, timedelta

from pydantic import BaseModel, ConfigDict, HttpUrl


# ── Requests ──────────────────────────────────────────────────────────


class RestructRequest(BaseModel):
    """POST /restruct request body."""
    url: HttpUrl
    target_language: str = "original"


# ── Responses ─────────────────────────────────────────────────────────


class EmbeddingInfo(BaseModel):
    """Embedding metadata returned in document responses (vector omitted)."""
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    model: str
    dimensions: int
    created_at: datetime


class WebDocumentResponse(BaseModel):
    """Full web document returned by the API."""
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    url: str
    normalized_url: str
    content_hash: str | None = None
    title: str | None = None
    markdown: str | None = None
    summary: str | None = None
    document_type: str | None = None
    categories: list[str] | None = None
    language: str | None = None
    published_at: datetime | None = None
    source_domain: str | None = None
    metadata: dict | None = None
    extraction_version: str
    created_at: datetime
    updated_at: datetime
    ttl: timedelta | None = None
    last_checked_at: datetime | None = None
    expires_at: datetime | None = None
    embeddings: list[EmbeddingInfo] = []


class RestructResponse(BaseModel):
    """Response wrapper for POST /restruct."""
    document: WebDocumentResponse
    cached: bool  # True when an existing document was returned
