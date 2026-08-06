"""Extraction pipeline — orchestrates the full URL→document flow.

Pipeline steps:
  1. Normalize URL and check for existing document (dedup).
  2. Fetch raw HTML (direct, or Firecrawl fallback on failure).
  3. Extract metadata from HTML.
  4. Trafilatura content extraction (HTML output).
  5. clean_html — normalize image tags and attributes.
  6. Markdownify (HTML → Markdown with ATX headings, backslash newlines).
  7. Post-processing — fix word spacing (camelCase splits).
  8. Generate Ollama embedding (qwen3-embedding:0.6b, 1024 dims).
  9. Persist document + embedding to PostgreSQL.
"""

import asyncio
import logging
import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from markdownify import markdownify as md
from sqlalchemy.ext.asyncio import AsyncSession
from trafilatura import extract

from bs4 import BeautifulSoup

from app.config import settings
from app.models.web_document import WebDocument
from app.services import (
    cleaner,
    embedder,
    fetcher,
    link_preserver,
    persistence,
    url_utils,
)

logger = logging.getLogger(__name__)

_CAMEL_WORD_RE = re.compile(r"([a-z])([A-Z])")

# PostgreSQL cannot store NUL bytes or most C0 control characters in TEXT.
_CONTROL_CHAR_RE = re.compile(
    r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]",
)


def _sanitize_text(value: str) -> str:
    """Strip characters that PostgreSQL rejects in TEXT columns."""
    return _CONTROL_CHAR_RE.sub("", value)

_MARKDOWNIFY_OPTS = dict(
    heading_style="ATX",
    bullets="-",
    strip=["script", "style", "nav", "footer", "header", "button"],
    newline_style="BACKSLASH",
    autolinks=True,
)

# TTL cache control constants
_DEFAULT_TTL = timedelta(hours=1)
_MIN_TTL = timedelta(minutes=15)
_MAX_TTL = timedelta(days=30)


@dataclass
class PipelineResult:
    """Result of running the extraction pipeline."""
    document: WebDocument
    cached: bool


async def run(url: str, session: AsyncSession, target_language: str = "original") -> PipelineResult:
    """Execute the full extraction pipeline for *url*.

    Three possible outcomes:
      1. New URL            → fetch, process, save, return (cached=False)
      2. Cached & valid TTL → return existing (cached=True)
      3. Cached & expired   → re-fetch, re-process, adapt TTL (cached=False)
    """
    normalized = url_utils.normalize_url(url)
    logger.info("Normalized URL: %s → %s", url, normalized)

    existing = await persistence.find_by_normalized_url(session, normalized)
    if existing is not None:
        now = datetime.now(timezone.utc)
        expires_at = existing.updated_at + existing.ttl
        if now <= expires_at:
            logger.info("Cache valid for %s (document %s)", normalized, existing.id)
            return PipelineResult(document=existing, cached=True)
        logger.info("Cache expired for %s — revalidating", normalized)
        return await _revalidate(existing, url, normalized, session, target_language)

    return await _fetch_and_save(url, normalized, session, target_language)


async def _fetch_and_save(
    url: str,
    normalized: str,
    session: AsyncSession,
    target_language: str = "original",
) -> PipelineResult:
    """Fetch, extract, and persist a new document (no prior cache)."""
    # ── Fetch HTML ─────────────────────────────────────────────────
    logger.info("Fetching HTML from %s", url)
    raw_html = await fetcher.fetch_html(url)

    # ── Parse HTML once for reuse ─────────────────────────────────
    soup = await asyncio.to_thread(BeautifulSoup, raw_html, "lxml")

    # ── Extract metadata ───────────────────────────────────────────
    logger.info("Extracting metadata...")
    extracted_meta = await asyncio.to_thread(_parse_metadata, raw_html, soup)

    # ── Trafilatura content extraction ─────────────────────────────
    logger.info("Running Trafilatura content extraction...")
    extracted_html = await asyncio.to_thread(
        extract,
        raw_html,
        output_format="html",
        include_comments=True,
        include_links=True,
        include_tables=True,
        include_images=True,
        favor_recall=True,
    )

    # ── clean → markdownify → word-spacing fix → reapply links ────
    if extracted_html:
        logger.info("Cleaning extracted HTML...")
        cleaned_html = await asyncio.to_thread(cleaner.clean_html, extracted_html)

        logger.info("Converting HTML to Markdown...")
        raw_markdown = await asyncio.to_thread(md, cleaned_html, **_MARKDOWNIFY_OPTS)

        logger.info("Post-processing markdown...")
        extracted_markdown = _CAMEL_WORD_RE.sub(r"\1 \2", raw_markdown)

        original_links = await asyncio.to_thread(link_preserver.extract_links, raw_html, url, soup)
        if original_links:
            extracted_markdown = await asyncio.to_thread(link_preserver.reapply_links, extracted_markdown, original_links)

        extracted_markdown = _sanitize_text(extracted_markdown)
    else:
        extracted_markdown = ""

    # ── Generate embedding ─────────────────────────────────────────
    logger.info("Generating embedding...")
    embedding_vector = await embedder.generate_embedding(extracted_markdown)

    # ── Compute hashes and persist ─────────────────────────────────
    c_hash = (
        url_utils.content_hash(extracted_markdown)
        if extracted_markdown else None
    )
    source_domain = url_utils.extract_domain(url)

    parsed_date = _parse_datetime(extracted_meta.get("published_at"))

    metadata_json = {}
    if extracted_meta.get("author"):
        metadata_json["author"] = extracted_meta["author"]

    document = await persistence.save_document(
        session,
        url=url,
        normalized_url=normalized,
        content_hash=c_hash,
        title=extracted_meta.get("title"),
        markdown=extracted_markdown,
        summary=extracted_meta.get("summary"),
        document_type=extracted_meta.get("document_type"),
        categories=None,
        language=extracted_meta.get("language"),
        published_at=parsed_date,
        source_domain=source_domain,
        metadata=metadata_json,
        extraction_version=settings.extraction_version,
        embedding_vector=embedding_vector,
        embedding_model=settings.ollama_embedding_model,
        embedding_dimensions=1024,  # qwen3-embedding:0.6b
        ttl=_DEFAULT_TTL,
        last_checked_at=datetime.now(timezone.utc),
    )

    logger.info("Document saved: %s", document.id)
    return PipelineResult(document=document, cached=False)


async def _revalidate(
    existing: WebDocument,
    url: str,
    normalized: str,
    session: AsyncSession,
    target_language: str = "original",
) -> PipelineResult:
    """Re-fetch an expired document, compare content, and adapt TTL."""
    # ── Fetch HTML ─────────────────────────────────────────────────
    logger.info("Re-fetching HTML from %s", url)
    raw_html = await fetcher.fetch_html(url)

    # ── Parse HTML once for reuse ─────────────────────────────────
    soup = await asyncio.to_thread(BeautifulSoup, raw_html, "lxml")

    # ── Extract metadata ───────────────────────────────────────────
    logger.info("Extracting metadata...")
    extracted_meta = await asyncio.to_thread(_parse_metadata, raw_html, soup)

    # ── Trafilatura content extraction ─────────────────────────────
    logger.info("Running Trafilatura content extraction...")
    extracted_html = await asyncio.to_thread(
        extract,
        raw_html,
        output_format="html",
        include_comments=True,
        include_tables=True,
        include_images=True,
        favor_recall=True,
    )

    # ── clean → markdownify → word-spacing fix → reapply links ────
    if extracted_html:
        logger.info("Cleaning extracted HTML...")
        cleaned_html = await asyncio.to_thread(cleaner.clean_html, extracted_html)

        logger.info("Converting HTML to Markdown...")
        raw_markdown = await asyncio.to_thread(md, cleaned_html, **_MARKDOWNIFY_OPTS)

        logger.info("Post-processing markdown...")
        extracted_markdown = _CAMEL_WORD_RE.sub(r"\1 \2", raw_markdown)

        original_links = await asyncio.to_thread(link_preserver.extract_links, raw_html, url, soup)
        if original_links:
            extracted_markdown = await asyncio.to_thread(link_preserver.reapply_links, extracted_markdown, original_links)

        extracted_markdown = _sanitize_text(extracted_markdown)
    else:
        extracted_markdown = ""

    # ── Generate embedding ─────────────────────────────────────────
    logger.info("Generating embedding...")
    embedding_vector = await embedder.generate_embedding(extracted_markdown)

    # ── Compute hash and compare ───────────────────────────────────
    new_hash = (
        url_utils.content_hash(extracted_markdown)
        if extracted_markdown else None
    )
    now = datetime.now(timezone.utc)

    parsed_date = _parse_datetime(extracted_meta.get("published_at"))

    metadata_json = {}
    if extracted_meta.get("author"):
        metadata_json["author"] = extracted_meta["author"]

    if new_hash != existing.content_hash:
        # Content changed → reduce TTL
        new_ttl = max(existing.ttl / 2, _MIN_TTL) if existing.ttl else _DEFAULT_TTL
        logger.info("Content changed for %s — reducing TTL to %s", normalized, new_ttl)
        await persistence.update_document_content(
            session, existing,
            markdown=extracted_markdown,
            content_hash=new_hash,
            title=extracted_meta.get("title"),
            summary=extracted_meta.get("summary"),
            document_type=extracted_meta.get("document_type"),
            language=extracted_meta.get("language"),
            published_at=parsed_date,
            metadata=metadata_json,
            embedding_vector=embedding_vector,
            embedding_model=settings.ollama_embedding_model,
            embedding_dimensions=1024,  # qwen3-embedding:0.6b
            ttl=new_ttl,
            last_checked_at=now,
        )
    else:
        # Content unchanged → increase TTL
        new_ttl = min(existing.ttl * 2, _MAX_TTL) if existing.ttl else _DEFAULT_TTL
        logger.info("Content unchanged for %s — increasing TTL to %s", normalized, new_ttl)
        await persistence.update_document_checked(
            session, existing,
            ttl=new_ttl,
            last_checked_at=now,
        )

    await session.refresh(existing)
    return PipelineResult(document=existing, cached=False)


def _parse_metadata(html: str, soup: BeautifulSoup | None = None) -> dict:
    """Extract metadata fields from HTML using BeautifulSoup."""
    if soup is None:
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(html, "lxml")

    meta = {
        "title": None,
        "summary": None,
        "document_type": None,
        "language": None,
        "published_at": None,
        "author": None,
    }

    html_tag = soup.find("html")
    if html_tag and html_tag.has_attr("lang"):
        meta["language"] = html_tag["lang"]

    title_tag = soup.find("title")
    if title_tag:
        meta["title"] = title_tag.get_text(strip=True)
    if not meta["title"]:
        og_title = soup.find("meta", property="og:title")
        if og_title:
            meta["title"] = og_title.get("content")

    desc_tag = soup.find("meta", attrs={"name": "description"})
    if desc_tag:
        meta["summary"] = desc_tag.get("content")
    if not meta["summary"]:
        og_desc = soup.find("meta", property="og:description")
        if og_desc:
            meta["summary"] = og_desc.get("content")

    og_type = soup.find("meta", property="og:type")
    if og_type:
        meta["document_type"] = og_type.get("content")

    pub_tag = soup.find("meta", property="article:published_time")
    if pub_tag:
        meta["published_at"] = pub_tag.get("content")
    else:
        time_tag = soup.find("time")
        if time_tag and time_tag.has_attr("datetime"):
            meta["published_at"] = time_tag["datetime"]

    author_tag = soup.find("meta", attrs={"name": "author"})
    if author_tag:
        meta["author"] = author_tag.get("content")
    if not meta["author"]:
        og_author = soup.find("meta", property="article:author")
        if og_author:
            meta["author"] = og_author.get("content")

    return meta


def _parse_datetime(value: str | None) -> datetime | None:
    """Best-effort parse of an ISO 8601 datetime string."""
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        logger.warning("Could not parse published_at: %r", value)
        return None
