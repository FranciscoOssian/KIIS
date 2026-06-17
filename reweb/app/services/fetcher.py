"""Async HTML fetcher with timeout and browser-like headers."""

import httpx

from app.config import settings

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


async def fetch_html(url: str) -> str:
    """Fetch the HTML content of *url*.

    Uses httpx with a configurable timeout and browser-like headers
    to reduce bot-detection blocks.

    Raises:
        FetchError: on network errors, timeouts, or non-2xx responses.
    """
    try:
        async with httpx.AsyncClient(
            headers=_DEFAULT_HEADERS,
            follow_redirects=True,
            timeout=httpx.Timeout(settings.fetch_timeout),
        ) as client:
            response = await client.get(str(url))
            response.raise_for_status()

            # Prefer declared encoding, fall back to UTF-8
            response.encoding = response.encoding or "utf-8"
            return response.text

    except httpx.TimeoutException as exc:
        raise FetchError(f"Timeout fetching {url}: {exc}") from exc
    except httpx.HTTPStatusError as exc:
        raise FetchError(
            f"HTTP {exc.response.status_code} fetching {url}"
        ) from exc
    except httpx.RequestError as exc:
        raise FetchError(f"Network error fetching {url}: {exc}") from exc
