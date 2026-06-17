"""FastAPI dependencies — authentication, rate limiting, and DB session injection."""

import logging

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db.session import get_session

logger = logging.getLogger(__name__)

_bearer_scheme = HTTPBearer()


async def verify_token(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
) -> str:
    """Validate the bearer token against the configured API token.

    Returns the token on success, raises 401 on failure.
    """
    if credentials.credentials != settings.reweb_api_token:
        logger.warning("Rejected request with invalid token")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API token",
        )
    return credentials.credentials


async def get_db(
    session: AsyncSession = Depends(get_session),
) -> AsyncSession:
    """Alias dependency for clarity in route signatures."""
    return session
