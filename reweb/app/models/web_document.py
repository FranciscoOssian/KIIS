"""WebDocument model — the core entity for ingested web pages."""

import uuid
from datetime import datetime, timedelta

from sqlalchemy import DateTime, Index, Interval, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class WebDocument(Base):
    __tablename__ = "web_documents"
    __table_args__ = (
        Index("ix_reweb_wd_normalized_url", "normalized_url", unique=True),
        Index("ix_reweb_wd_content_hash", "content_hash"),
        Index("ix_reweb_wd_source_domain", "source_domain"),
        Index("ix_reweb_wd_document_type", "document_type"),
        Index("ix_reweb_wd_created_at", "created_at"),
        {"schema": "reweb"},
    )

    # Primary key
    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4
    )

    # URL fields
    url: Mapped[str] = mapped_column(Text, nullable=False, comment="Original URL as submitted")
    normalized_url: Mapped[str] = mapped_column(
        Text, nullable=False, comment="Canonicalized URL for deduplication"
    )
    content_hash: Mapped[str | None] = mapped_column(
        String(64), nullable=True, comment="SHA-256 of markdown for cross-URL dedup"
    )

    # Extracted structured fields
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    markdown: Mapped[str | None] = mapped_column(Text, nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    document_type: Mapped[str | None] = mapped_column(
        String(50), nullable=True, comment="article, news, blog, research, report, etc."
    )
    categories: Mapped[list[str] | None] = mapped_column(
        ARRAY(Text), nullable=True, comment="Tags/categories detected from the page"
    )
    language: Mapped[str | None] = mapped_column(String(10), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, comment="Publication date detected from the page"
    )
    source_domain: Mapped[str | None] = mapped_column(
        String(255), nullable=True, comment="Extracted from URL, e.g. infomoney.com.br"
    )

    # Flexible metadata — stores detected extras like author, sentiment,
    # key entities, reading time, etc. without requiring schema changes.
    meta: Mapped[dict | None] = mapped_column(
        "metadata", JSONB, nullable=True, default=dict
    )

    # Pipeline tracking
    extraction_version: Mapped[str] = mapped_column(
        String(20), nullable=False, comment="Pipeline version that produced this record"
    )

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # TTL cache control
    ttl: Mapped[timedelta] = mapped_column(
        Interval(), nullable=False,
        server_default=func.text("INTERVAL '1 hour'"),
        comment="Time-to-live: how long the cached content is considered valid"
    )
    last_checked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True,
        comment="Last time the URL was actually fetched and checked"
    )

    # Relationships
    embeddings: Mapped[list["WebDocumentEmbedding"]] = relationship(
        back_populates="document", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<WebDocument id={self.id} url={self.url!r}>"
