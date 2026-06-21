"""POST /restruct — the main extraction endpoint."""

import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.dependencies import get_db, verify_token
from app.schemas.documents import RestructRequest, RestructResponse, WebDocumentResponse
from app.services import pipeline
from app.services.fetcher import FetchError

logger = logging.getLogger(__name__)

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


def _doc_to_response(doc) -> WebDocumentResponse:
    """Map a WebDocument ORM instance to its Pydantic response."""
    expires_at = doc.updated_at + doc.ttl if doc.updated_at and doc.ttl else None
    return WebDocumentResponse(
        id=doc.id,
        url=doc.url,
        normalized_url=doc.normalized_url,
        content_hash=doc.content_hash,
        title=doc.title,
        markdown=doc.markdown,
        summary=doc.summary,
        document_type=doc.document_type,
        categories=doc.categories,
        language=doc.language,
        published_at=doc.published_at,
        source_domain=doc.source_domain,
        metadata=doc.meta,
        extraction_version=doc.extraction_version,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
        ttl=doc.ttl,
        last_checked_at=doc.last_checked_at,
        expires_at=expires_at,
        embeddings=doc.embeddings,
    )


@router.post(
    "/restruct",
    response_model=RestructResponse,
    status_code=status.HTTP_200_OK,
    summary="Extract and structure a web page",
    description="Fetches a URL, extracts structured markdown "
                "and metadata, generates an embedding, and stores the result. "
                "Returns cached result if the URL was already processed.",
)
@limiter.limit(settings.rate_limit)
async def restruct(
    request: Request,
    body: RestructRequest,
    _token: str = Depends(verify_token),
    session: AsyncSession = Depends(get_db),
) -> RestructResponse:
    url_str = str(body.url)

    try:
        result = await pipeline.run(url_str, session, target_language=body.target_language)
    except FetchError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to fetch URL: {exc}",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Extraction failed: {exc}",
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected error processing %s", url_str)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal error during extraction",
        ) from exc

    return RestructResponse(
        document=_doc_to_response(result.document),
        cached=result.cached,
    )
