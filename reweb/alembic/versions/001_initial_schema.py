"""Initial ReWeb schema — web_documents and web_document_embeddings.

Revision ID: 001
Revises: None
Create Date: 2026-06-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ARRAY, JSONB

# revision identifiers, used by Alembic.
revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create the reweb schema to isolate ReWeb tables from KIIS tables
    op.execute("CREATE SCHEMA IF NOT EXISTS reweb")

    # Enable pgvector extension (requires superuser on first install)
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    # ── web_documents ─────────────────────────────────────────────
    op.create_table(
        "web_documents",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("url", sa.Text(), nullable=False, comment="Original URL as submitted"),
        sa.Column("normalized_url", sa.Text(), nullable=False, comment="Canonicalized URL for deduplication"),
        sa.Column("content_hash", sa.String(64), nullable=True, comment="SHA-256 of markdown"),
        sa.Column("title", sa.Text(), nullable=True),
        sa.Column("markdown", sa.Text(), nullable=True),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("document_type", sa.String(50), nullable=True, comment="article, news, blog, etc."),
        sa.Column("categories", ARRAY(sa.Text()), nullable=True),
        sa.Column("language", sa.String(10), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("source_domain", sa.String(255), nullable=True),
        sa.Column("metadata", JSONB(), nullable=True),
        sa.Column("extraction_version", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("ttl", sa.Interval(), nullable=False, server_default=sa.text("INTERVAL '1 hour'")),
        sa.Column("last_checked_at", sa.DateTime(timezone=True), nullable=True),
        schema="reweb",
    )

    op.create_index("ix_reweb_wd_normalized_url", "web_documents", ["normalized_url"], unique=True, schema="reweb")
    op.create_index("ix_reweb_wd_content_hash", "web_documents", ["content_hash"], schema="reweb")
    op.create_index("ix_reweb_wd_source_domain", "web_documents", ["source_domain"], schema="reweb")
    op.create_index("ix_reweb_wd_document_type", "web_documents", ["document_type"], schema="reweb")
    op.create_index("ix_reweb_wd_created_at", "web_documents", ["created_at"], schema="reweb")

    # ── web_document_embeddings ───────────────────────────────────
    # Using raw SQL for the vector column since Alembic doesn't natively
    # support the pgvector Vector type.
    op.execute("""
        CREATE TABLE reweb.web_document_embeddings (
            id          UUID PRIMARY KEY,
            document_id UUID NOT NULL REFERENCES reweb.web_documents(id) ON DELETE CASCADE,
            model       VARCHAR(100) NOT NULL,
            dimensions  INTEGER NOT NULL,
            embedding   vector(1024) NOT NULL,  -- qwen3-embedding:0.6b
            created_at  TIMESTAMPTZ DEFAULT now()
        )
    """)

    op.create_index(
        "ix_reweb_wde_document_id",
        "web_document_embeddings",
        ["document_id"],
        schema="reweb",
    )


def downgrade() -> None:
    op.drop_table("web_document_embeddings", schema="reweb")
    op.drop_table("web_documents", schema="reweb")
    op.execute("DROP SCHEMA IF EXISTS reweb CASCADE")
