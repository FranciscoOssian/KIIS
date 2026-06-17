"""URL normalization and content hashing utilities.

Normalization rules:
  1. Lowercase scheme and host.
  2. Strip trailing slash from path (keep root /).
  3. Remove known tracking query parameters.
  4. Sort remaining query parameters alphabetically.
  5. Strip URL fragment entirely.

Content hashing:
  SHA-256 of the markdown text. Allows detecting duplicate content
  even when accessed through different URLs.
"""

import hashlib
import re
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

# Common tracking / analytics parameters that don't affect page content.
_TRACKING_PARAMS: set[str] = {
    "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
    "fbclid", "gclid", "mc_cid", "mc_eid", "msclkid",
    "ref", "source", "si", "s",
    "_ga", "_gl", "_hsenc", "_hsmi",
    "yclid", "igshid", "ncid",
}


def normalize_url(url: str) -> str:
    """Return a canonical form of *url* for deduplication."""
    parsed = urlparse(url)

    scheme = parsed.scheme.lower()
    netloc = parsed.netloc.lower()

    # Strip trailing slash but keep root
    path = parsed.path.rstrip("/") or "/"

    # Remove text fragments (Chrome highlight links)
    # e.g. #:~:text=something
    # Normal fragments are also stripped since they don't change content.

    # Filter tracking params, sort the rest
    params = parse_qs(parsed.query, keep_blank_values=False)
    filtered = {
        k: sorted(v)
        for k, v in params.items()
        if k.lower() not in _TRACKING_PARAMS
    }
    query = urlencode(sorted(filtered.items()), doseq=True) if filtered else ""

    return urlunparse((scheme, netloc, path, "", query, ""))


def extract_domain(url: str) -> str:
    """Extract the bare domain from a URL (strips www. prefix)."""
    host = urlparse(url).netloc.lower()
    return re.sub(r"^www\.", "", host)


def content_hash(markdown: str) -> str:
    """SHA-256 hex digest of the markdown content."""
    return hashlib.sha256(markdown.encode("utf-8")).hexdigest()
