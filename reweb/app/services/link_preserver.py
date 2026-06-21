"""Link preservation — extract links from HTML before trafilatura strips them
and reapply them after markdown conversion.
"""

import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup

Link = tuple[str, str]  # (text, href)


def extract_links(html: str, base_url: str, soup: BeautifulSoup | None = None) -> list[Link]:
    """Extract (text, href) tuples from <a> tags in *html*.

    Relative URLs are resolved to absolute using *base_url*.
    Returns links in document order.
    """
    if soup is None:
        soup = BeautifulSoup(html, "lxml")
    links: list[Link] = []

    for a_tag in soup.find_all("a"):
        href = a_tag.get("href")
        text = a_tag.get_text(strip=True, separator=" ")
        if not href or not text:
            continue
        absolute_href = urljoin(base_url, href)
        links.append((text, absolute_href))

    return links


def reapply_links(markdown: str, links: list[Link]) -> str:
    """Reapply *links* into *markdown*, skipping text already inside ``[...](...)``."""
    if not markdown or not links:
        return markdown

    # Protect existing markdown links with placeholders so neither
    # their labels nor their URLs are matched during text replacement.
    _LINK_PLACEHOLDER_PREFIX = "\x00LINK"
    placeholders: list[str] = []

    def _protect(m: re.Match) -> str:
        placeholders.append(m.group(0))
        return f"{_LINK_PLACEHOLDER_PREFIX}{len(placeholders) - 1}\x00"

    md = re.sub(r"\[([^\[\]]+)\]\(([^)]*)\)", _protect, markdown)

    for text, href in links:
        if not text or not href:
            continue
        escaped = re.escape(text)
        md = re.sub(escaped, f"[{text}]({href})", md, count=1)

    # Restore placeholders
    for i, original in enumerate(placeholders):
        md = md.replace(f"{_LINK_PLACEHOLDER_PREFIX}{i}\x00", original)

    return md
