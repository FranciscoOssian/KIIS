"""Embedding generator using Ollama.

Calls the Ollama server API to generate embeddings. Ollama manages the
model in memory, so this service only makes HTTP requests.

The /api/embed endpoint returns L2-normalized embeddings.
"""

import asyncio
import logging
from typing import Any

from ollama import Client

from app.config import settings

logger = logging.getLogger(__name__)

_EMBEDDING_DIMENSIONS = 1024  # qwen3-embedding:0.6b


async def generate_embedding(text: str) -> list[float]:
    """Generate embedding for text using Ollama server.

    Args:
        text: Input text to embed.

    Returns:
        Normalized embedding vector (1024 dimensions).

    Raises:
        Exception: If the Ollama server is unreachable or returns error.
    """
    ollama_url = settings.ollama_base_url or "http://localhost:11434"
    ollama_model = settings.ollama_embedding_model or "qwen3-embedding:0.6b"

    def _embed() -> Any:
        client = Client(host=ollama_url)
        return client.embed(model=ollama_model, input=text)

    try:
        response = await asyncio.to_thread(_embed)

        embeddings = response.get("embeddings")
        if not embeddings or not isinstance(embeddings, list):
            raise ValueError("Ollama response missing embeddings field")

        embedding = embeddings[0]

        if not isinstance(embedding, list) or len(embedding) != _EMBEDDING_DIMENSIONS:
            logger.warning(
                "Unexpected embedding dimension: expected %d, got %d",
                _EMBEDDING_DIMENSIONS,
                len(embedding),
            )

        return embedding

    except Exception as e:
        logger.error("Failed to generate embedding via Ollama: %s", e)
        raise
