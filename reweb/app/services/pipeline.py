"""Extraction pipeline — orchestrates the full URL→document flow.

Pipeline steps:
  1. Normalize URL and check for existing document (dedup).
  2. Fetch raw HTML.
  3. Clean HTML for LLM consumption.
  4. LLM extraction → structured markdown + metadata.
  5. Generate BGE embedding from markdown.
  6. Persist document + embedding to PostgreSQL.
"""

import asyncio
import logging
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.web_document import WebDocument
from app.services import (
    cleaner,
    embedder,
    fetcher,
    persistence,
    url_utils,
)
from app.services.llm_extractor import llm_extractor

logger = logging.getLogger(__name__)


@dataclass
class PipelineResult:
    """Result of running the extraction pipeline."""
    document: WebDocument
    cached: bool


async def run(url: str, session: AsyncSession, target_language: str = "original") -> PipelineResult:
    """Execute the full extraction pipeline for *url*.

    If a document with the same normalized URL already exists,
    returns it immediately (cached=True).
    """
    # ── Step 1: Normalize and deduplicate ──────────────────────────
    normalized = url_utils.normalize_url(url)
    logger.info("Normalized URL: %s → %s", url, normalized)

    existing = await persistence.find_by_normalized_url(session, normalized)
    if existing is not None:
        logger.info("Cache hit for %s (document %s)", normalized, existing.id)
        return PipelineResult(document=existing, cached=True)

    # ── Step 2: Fetch HTML ─────────────────────────────────────────
    logger.info("Fetching HTML from %s", url)
    raw_html = await fetcher.fetch_html(url)

    # ── Step 3: Clean HTML and Extract Metadata ────────────────────
    logger.info("Cleaning HTML and extracting metadata...")
    
    def _parse_metadata_and_clean(html: str) -> tuple[str, dict]:
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(html, "lxml")
        
        meta = {
            "title": None,
            "summary": None,
            "document_type": None,
            "language": None,
            "published_at": None,
            "author": None
        }

        # Language
        html_tag = soup.find("html")
        if html_tag and html_tag.has_attr("lang"):
            meta["language"] = html_tag["lang"]

        # Title
        title_tag = soup.find("title")
        if title_tag:
            meta["title"] = title_tag.get_text(strip=True)
        if not meta["title"]:
            og_title = soup.find("meta", property="og:title")
            if og_title: meta["title"] = og_title.get("content")

        # Summary
        desc_tag = soup.find("meta", attrs={"name": "description"})
        if desc_tag: meta["summary"] = desc_tag.get("content")
        if not meta["summary"]:
            og_desc = soup.find("meta", property="og:description")
            if og_desc: meta["summary"] = og_desc.get("content")

        # Document Type
        og_type = soup.find("meta", property="og:type")
        if og_type: meta["document_type"] = og_type.get("content")

        # Published At
        pub_tag = soup.find("meta", property="article:published_time")
        if pub_tag:
            meta["published_at"] = pub_tag.get("content")
        else:
            time_tag = soup.find("time")
            if time_tag and time_tag.has_attr("datetime"):
                meta["published_at"] = time_tag["datetime"]

        # Author
        author_tag = soup.find("meta", attrs={"name": "author"})
        if author_tag: meta["author"] = author_tag.get("content")
        if not meta["author"]:
            og_author = soup.find("meta", property="article:author")
            if og_author: meta["author"] = og_author.get("content")

        return cleaner.clean_html(html), meta

    cleaned_html, extracted_meta = await asyncio.to_thread(_parse_metadata_and_clean, raw_html)

    # ── Step 4: LLM extraction ─────────────────────────────────────
    logger.info("Running LLM extraction (target_language=%s)...", target_language)
    extracted_markdown = await llm_extractor.extract(cleaned_html, target_language=target_language)

    # ── Step 5: Generate embedding ─────────────────────────────────
    logger.info("Generating embedding...")
    embedding_text = extracted_markdown or ""
    embedding_vector = await embedder.generate_embedding(embedding_text)

    # ── Step 6: Compute hashes and persist ─────────────────────────
    c_hash = (
        url_utils.content_hash(extracted_markdown)
        if extracted_markdown else None
    )
    source_domain = url_utils.extract_domain(url)
    
    # Optional parsing of datetime
    parsed_date = _parse_datetime(extracted_meta["published_at"])
    
    metadata_json = {}
    if extracted_meta["author"]:
        metadata_json["author"] = extracted_meta["author"]

    document = await persistence.save_document(
        session,
        url=url,
        normalized_url=normalized,
        content_hash=c_hash,
        title=extracted_meta["title"],
        markdown=extracted_markdown,
        summary=extracted_meta["summary"],
        document_type=extracted_meta["document_type"],
        categories=None,
        language=extracted_meta["language"],
        published_at=parsed_date,
        source_domain=source_domain,
        metadata=metadata_json,
        extraction_version=settings.extraction_version,
        embedding_vector=embedding_vector,
        embedding_model=settings.embedding_model,
        embedding_dimensions=settings.embedding_dimensions,
    )

    logger.info("Document saved: %s", document.id)
    return PipelineResult(document=document, cached=False)


def _parse_datetime(value: str | None) -> datetime | None:
    """Best-effort parse of an ISO 8601 datetime string from the LLM."""
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        logger.warning("Could not parse published_at: %r", value)
        return None
