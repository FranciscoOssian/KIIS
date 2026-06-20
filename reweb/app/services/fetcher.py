"""Async HTML fetcher with Firecrawl fallback.

Primary: direct httpx request with browser-like headers.
Fallback: Firecrawl scrape (HTML only) when direct fetch fails,
          with rate limiting respecting free-tier limits (10 RPM, 2 concurrent).
"""

import asyncio
import logging
import time
from collections import deque

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

_DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/125.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,pt-BR;q=0.8,pt;q=0.7",
}


class FetchError(Exception):
    """Raised when HTML fetching fails."""


class _FirecrawlRateLimiter:
    """Token-bucket rate limiter + semaphore for Firecrawl free-tier limits."""

    def __init__(self, max_rpm: int, max_concurrency: int) -> None:
        self._max_rpm = max_rpm
        self._semaphore = asyncio.Semaphore(max_concurrency)
        self._timestamps: deque[float] = deque()

    async def acquire(self) -> None:
        await self._semaphore.acquire()
        try:
            await self._wait_for_quota()
        except Exception:
            self._semaphore.release()
            raise

    def release(self) -> None:
        self._semaphore.release()

    async def _wait_for_quota(self) -> None:
        while True:
            now = time.monotonic()
            while self._timestamps and now - self._timestamps[0] >= 60.0:
                self._timestamps.popleft()

            if len(self._timestamps) < self._max_rpm:
                self._timestamps.append(time.monotonic())
                return

            oldest = self._timestamps[0]
            wait = 60.0 - (now - oldest) + 0.05
            if wait > 0:
                logger.info("Firecrawl rate limit reached, waiting %.1fs", wait)
                await asyncio.sleep(wait)


_limiter: _FirecrawlRateLimiter | None = None


def _get_limiter() -> _FirecrawlRateLimiter:
    global _limiter
    if _limiter is None:
        _limiter = _FirecrawlRateLimiter(
            max_rpm=settings.firecrawl_max_rpm,
            max_concurrency=settings.firecrawl_max_concurrency,
        )
    return _limiter


async def _fetch_via_firecrawl(url: str) -> str:
    """Fetch HTML via Firecrawl (fallback path).

    Uses Firecrawl's scrape endpoint requesting only HTML format.
    The returned HTML then flows through the normal pipeline
    (Trafilatura → clean_html → Markdownify) for consistency.
    """
    from firecrawl import FirecrawlApp

    limiter = _get_limiter()
    await limiter.acquire()
    try:
        logger.info("Attempting Firecrawl fetch for %s", url)
        app = FirecrawlApp(api_key=settings.firecrawl_api_key)
        result = app.scrape_url(url, params={"formats": ["html"]})

        html = result.get("html") if isinstance(result, dict) else None
        if not html:
            metadata = result.get("metadata", {}) if isinstance(result, dict) else {}
            html = metadata.get("html")

        if not html:
            raise FetchError(f"Firecrawl returned no HTML for {url}")

        logger.info("Firecrawl fetch succeeded for %s", url)
        return html
    except FetchError:
        raise
    except Exception as exc:
        raise FetchError(f"Firecrawl error fetching {url}: {exc}") from exc
    finally:
        limiter.release()


async def fetch_html(url: str) -> str:
    """Fetch the HTML content of *url*.

    Tries a direct httpx request first. If that fails and a
    Firecrawl API key is configured, falls back to Firecrawl.

    Raises:
        FetchError: on network errors, timeouts, non-2xx responses,
                    or Firecrawl failures.
    """
    # ── Primary: direct httpx ─────────────────────────────────────
    try:
        async with httpx.AsyncClient(
            headers=_DEFAULT_HEADERS,
            follow_redirects=True,
            timeout=httpx.Timeout(settings.fetch_timeout),
        ) as client:
            response = await client.get(str(url))
            response.raise_for_status()

            response.encoding = response.encoding or "utf-8"
            return response.text

    except httpx.TimeoutException as exc:
        primary_err = FetchError(f"Timeout fetching {url}: {exc}")
    except httpx.HTTPStatusError as exc:
        primary_err = FetchError(
            f"HTTP {exc.response.status_code} fetching {url}"
        )
    except httpx.RequestError as exc:
        primary_err = FetchError(f"Network error fetching {url}: {exc}")

    # ── Fallback: Firecrawl ────────────────────────────────────────
    if settings.firecrawl_api_key:
        logger.warning(
            "Direct fetch failed for %s (%s), trying Firecrawl fallback",
            url, primary_err,
        )
        return await _fetch_via_firecrawl(url)

    raise primary_err
