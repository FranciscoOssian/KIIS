"""GET /documents/{id} — retrieve a stored web document."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db, verify_token
from app.schemas.documents import WebDocumentResponse
from app.services import persistence

router = APIRouter()


@router.get(
    "/documents/{document_id}",
    response_model=WebDocumentResponse,
    summary="Get a stored web document by ID",
)
async def get_document(
    document_id: uuid.UUID,
    _token: str = Depends(verify_token),
    session: AsyncSession = Depends(get_db),
) -> WebDocumentResponse:
    document = await persistence.find_by_id(session, document_id)
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document {document_id} not found",
        )

    return WebDocumentResponse(
        id=document.id,
        url=document.url,
        normalized_url=document.normalized_url,
        content_hash=document.content_hash,
        title=document.title,
        markdown=document.markdown,
        summary=document.summary,
        document_type=document.document_type,
        categories=document.categories,
        language=document.language,
        published_at=document.published_at,
        source_domain=document.source_domain,
        metadata=document.meta,
        extraction_version=document.extraction_version,
        created_at=document.created_at,
        updated_at=document.updated_at,
        embeddings=document.embeddings,
    )
