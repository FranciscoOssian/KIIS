"""HTML cleaner — normalizes image tags and attributes for clean markdown conversion.

Used after Trafilatura extraction to sanitize the intermediate HTML
before Markdownify converts it to Markdown.
"""

from bs4 import BeautifulSoup


def clean_html(html: str) -> str:
    """Normalize image tags and attributes for clean conversion.

    Steps:
      1. Find all <img> and <graphic> tags.
      2. Remove images without a src attribute.
      3. Normalize remaining images to only keep src and alt.
      4. Prettify the output for consistent markdown conversion.
    """
    soup = BeautifulSoup(html, "lxml")

    for tag in soup.find_all(["img", "graphic"]):
        src = tag.get("src")
        if not src:
            tag.decompose()
            continue
        tag.name = "img"
        tag.attrs = {"src": src, "alt": tag.get("alt", "")}

    return soup.prettify()
