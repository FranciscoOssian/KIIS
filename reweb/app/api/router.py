"""Main API router — aggregates all route modules."""

from fastapi import APIRouter

from app.api import documents, health, restruct

api_router = APIRouter()

# Public
api_router.include_router(health.router, tags=["health"])

# Authenticated
api_router.include_router(restruct.router, tags=["extraction"])
api_router.include_router(documents.router, tags=["documents"])
