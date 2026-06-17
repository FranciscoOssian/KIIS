"""BGE embedding generator using sentence-transformers.

Loads the model lazily on first use and caches it for subsequent calls.
Since sentence-transformers is synchronous and CPU-bound, embedding
generation is run in a thread pool via asyncio.to_thread().
"""

import asyncio
import logging

from sentence_transformers import SentenceTransformer

from app.config import settings

logger = logging.getLogger(__name__)

# Module-level model cache
_model: SentenceTransformer | None = None


def _get_model() -> SentenceTransformer:
    """Lazy-load the embedding model (first call downloads if needed)."""
    global _model
    if _model is None:
        logger.info("Loading embedding model: %s", settings.embedding_model)
        _model = SentenceTransformer(settings.embedding_model)
        logger.info("Embedding model loaded successfully.")
    return _model


def _encode_sync(text: str) -> list[float]:
    """Synchronous embedding generation."""
    model = _get_model()
    # BGE models benefit from a query prefix for retrieval tasks
    embedding = model.encode(
        text,
        normalize_embeddings=True,
        show_progress_bar=False,
    )
    return embedding.tolist()


async def generate_embedding(text: str) -> list[float]:
    """Generate a normalized embedding vector for the given text.

    Runs the CPU-bound model inference in a thread pool to avoid
    blocking the async event loop.
    """
    return await asyncio.to_thread(_encode_sync, text)
