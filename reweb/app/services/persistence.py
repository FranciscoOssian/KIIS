"""Database persistence layer — async CRUD for web documents and embeddings."""

import uuid
from datetime import datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.web_document import WebDocument
from app.models.web_document_embedding import WebDocumentEmbedding


async def find_by_normalized_url(
    session: AsyncSession,
    normalized_url: str,
) -> WebDocument | None:
    """Look up a document by its normalized URL (for deduplication)."""
    stmt = (
        select(WebDocument)
        .options(selectinload(WebDocument.embeddings))
        .where(WebDocument.normalized_url == normalized_url)
    )
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def find_by_id(
    session: AsyncSession,
    document_id: uuid.UUID,
) -> WebDocument | None:
    """Fetch a document by primary key."""
    stmt = (
        select(WebDocument)
        .options(selectinload(WebDocument.embeddings))
        .where(WebDocument.id == document_id)
    )
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def update_document_content(
    session: AsyncSession,
    document: WebDocument,
    *,
    markdown: str,
    content_hash: str | None,
    title: str | None,
    summary: str | None,
    document_type: str | None,
    language: str | None,
    published_at: datetime | None,
    metadata: dict | None,
    embedding_vector: list[float],
    embedding_model: str,
    embedding_dimensions: int,
    ttl: timedelta,
    last_checked_at: datetime,
) -> None:
    """Update document with new content and regenerate embedding.

    This updates all document fields and replaces the old embedding with a new
    one. ``updated_at`` is updated automatically by the ORM ``onupdate`` hook,
    which is the desired behavior when content has actually changed.
    """
    for attr, value in [
        ("markdown", markdown),
        ("content_hash", content_hash),
        ("title", title),
        ("summary", summary),
        ("document_type", document_type),
        ("language", language),
        ("published_at", published_at),
        ("meta", metadata),
        ("ttl", ttl),
        ("last_checked_at", last_checked_at),
    ]:
        setattr(document, attr, value)

    for emb in document.embeddings:
        await session.delete(emb)
    new_embedding = WebDocumentEmbedding(
        document=document,
        model=embedding_model,
        dimensions=embedding_dimensions,
        embedding=embedding_vector,
    )
    session.add(new_embedding)
    await session.commit()


async def update_document_checked(
    session: AsyncSession,
    document: WebDocument,
    *,
    ttl: timedelta,
    last_checked_at: datetime,
) -> None:
    """Update only TTL and last_checked_at (content unchanged).

    Uses a targeted UPDATE to avoid triggering the ``onupdate`` on
    ``updated_at``, which must remain unchanged when content hasn't
    actually changed.
    """
    stmt = (
        update(WebDocument)
        .where(WebDocument.id == document.id)
        .values(ttl=ttl, last_checked_at=last_checked_at)
    )
    await session.execute(stmt)
    await session.commit()


async def save_document(
    session: AsyncSession,
    *,
    url: str,
    normalized_url: str,
    content_hash: str | None,
    title: str | None,
    markdown: str | None,
    summary: str | None,
    document_type: str | None,
    categories: list[str] | None,
    language: str | None,
    published_at: datetime | None,
    source_domain: str | None,
    metadata: dict | None,
    extraction_version: str,
    embedding_vector: list[float],
    embedding_model: str,
    embedding_dimensions: int,
    ttl: timedelta = timedelta(hours=1),
    last_checked_at: datetime | None = None,
) -> WebDocument:
    """Persist a new web document with its embedding in a single transaction."""
    document = WebDocument(
        url=url,
        normalized_url=normalized_url,
        content_hash=content_hash,
        title=title,
        markdown=markdown,
        summary=summary,
        document_type=document_type,
        categories=categories,
        language=language,
        published_at=published_at,
        source_domain=source_domain,
        meta=metadata,
        extraction_version=extraction_version,
        ttl=ttl,
        last_checked_at=last_checked_at,
    )

    embedding = WebDocumentEmbedding(
        document=document,
        model=embedding_model,
        dimensions=embedding_dimensions,
        embedding=embedding_vector,
    )

    session.add(document)
    session.add(embedding)
    await session.commit()
    await session.refresh(document, attribute_names=["embeddings"])

    return document
