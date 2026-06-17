"""HTML cleaner — strips noise and prepares content for LLM consumption.

Evolved from the original Colab prototype (clean_html_strictly).
"""

import re

from bs4 import BeautifulSoup, Comment

# Tags that are pure noise for content extraction
_NOISE_TAGS = [
    "script", "style", "noscript", "header", "footer", "nav", "aside",
    "iframe", "svg", "meta", "link", "button", "form", "input", "select",
    "textarea", "dialog",
]

# Attributes allowed per tag (everything else is stripped)
_ALLOWED_ATTRS: dict[str, list[str]] = {
    "a": ["href"],
    "img": ["src", "alt"],
    "code": ["lang", "class"],
}

# CSS classes that indicate visual math rendering clutter
_MATH_VISUAL_RE = re.compile(r"katex-html|mjx-chtml|math-visual")

# Tracking fragment pattern in URLs
_TEXT_FRAGMENT_RE = re.compile(r"#:~:text=.*$")


def clean_html(html: str) -> str:
    """Clean raw HTML into a minimal, LLM-friendly representation.

    Steps:
      1. Remove HTML comments and noise tags.
      2. Extract MathML annotations as inline code.
      3. Strip visual-only math rendering.
      4. Scrub attributes (keep only semantic ones).
      5. Clean tracking fragments from links.
      6. Flatten empty wrapper elements.
      7. Remove zero-content elements.
      8. Final whitespace cleanup.
    """
    soup = BeautifulSoup(html, "lxml")

    # 1. Remove comments
    for comment in soup.find_all(string=lambda t: isinstance(t, Comment)):
        comment.extract()

    # Remove noise tags
    for tag in soup(_NOISE_TAGS):
        tag.decompose()

    # 2. MathML → inline code
    for math_tag in soup.find_all("math"):
        ann = math_tag.find("annotation")
        if ann:
            encoding = ann.get("encoding", "text/plain").lower()
            lang = (
                "latex" if "tex" in encoding
                else "asciimath" if "asciimath" in encoding
                else "text"
            )
            replacement = soup.new_tag("code", lang=lang)
            replacement.string = ann.get_text(strip=True)
            math_tag.replace_with(replacement)
        else:
            math_tag.decompose()

    # 3. Strip visual math clutter
    for visual in soup.find_all(class_=_MATH_VISUAL_RE):
        visual.decompose()

    # 4. Attribute cleaning and link scrubbing
    for tag in soup.find_all(True):
        if tag.name in _ALLOWED_ATTRS:
            tag.attrs = {
                k: v for k, v in tag.attrs.items()
                if k in _ALLOWED_ATTRS[tag.name]
            }
            # Remove text fragments from links
            if tag.name == "a" and "href" in tag.attrs:
                tag.attrs["href"] = _TEXT_FRAGMENT_RE.sub("", tag.attrs["href"])
        else:
            tag.attrs = {}

    # 5. Flatten empty wrappers (multiple passes)
    wrapper_tags = ["div", "span", "section", "article", "main"]
    semantic_tags = ["h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "code", "pre", "table", "blockquote"]
    for _ in range(5):
        for wrapper in soup.find_all(wrapper_tags):
            if not wrapper.attrs and not wrapper.find(semantic_tags):
                wrapper.unwrap()

    # 6. Remove zero-content elements
    for empty in soup.find_all():
        if (
            not empty.get_text(strip=True)
            and empty.name not in ("img", "br", "hr", "code")
        ):
            empty.decompose()

    # 7. Extract body and clean whitespace
    body = soup.find("body")
    output = body.prettify() if body else soup.prettify()
    output = output.replace("\u200b", "")  # zero-width spaces
    output = re.sub(r"\n\s*\n", "\n", output)

    return output.strip()
