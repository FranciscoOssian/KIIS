"""Database persistence layer — async CRUD for web documents and embeddings."""

import uuid

from sqlalchemy import select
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
    published_at: str | None,
    source_domain: str | None,
    metadata: dict | None,
    extraction_version: str,
    embedding_vector: list[float],
    embedding_model: str,
    embedding_dimensions: int,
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
