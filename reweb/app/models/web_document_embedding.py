"""WebDocumentEmbedding model — stores vector embeddings separately from documents."""

import uuid
from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config import settings
from app.models.base import Base


class WebDocumentEmbedding(Base):
    __tablename__ = "web_document_embeddings"
    __table_args__ = {"schema": "reweb"}

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4
    )
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("reweb.web_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    model: Mapped[str] = mapped_column(
        String(100), nullable=False, comment="Embedding model name, e.g. BAAI/bge-small-en-v1.5"
    )
    dimensions: Mapped[int] = mapped_column(
        Integer, nullable=False, comment="Vector dimensionality"
    )
    embedding: Mapped[list] = mapped_column(
        Vector(settings.embedding_dimensions), nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # Relationships
    document: Mapped["WebDocument"] = relationship(back_populates="embeddings")

    def __repr__(self) -> str:
        return f"<WebDocumentEmbedding id={self.id} model={self.model!r}>"
