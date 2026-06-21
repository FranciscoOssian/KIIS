"""Tests for link_preserver — extract_links and reapply_links."""

from app.services.link_preserver import extract_links, reapply_links


# ── extract_links ──────────────────────────────────────────────────────────


def test_extract_links_absolute_urls():
    html = '<a href="https://example.com/page">click here</a>'
    assert extract_links(html, "https://example.com") == [("click here", "https://example.com/page")]


def test_extract_links_relative_url():
    html = '<a href="/blog/post">read</a>'
    assert extract_links(html, "https://example.com") == [("read", "https://example.com/blog/post")]


def test_extract_links_relative_with_dots():
    html = '<a href="../other">back</a>'
    assert extract_links(html, "https://example.com/blog/page") == [("back", "https://example.com/other")]


def test_extract_links_skips_empty_href():
    html = '<a href="">nope</a><a href="/valid">yes</a>'
    assert extract_links(html, "https://example.com") == [("yes", "https://example.com/valid")]


def test_extract_links_skips_missing_href():
    html = '<a>no href</a><a href="/valid">yes</a>'
    assert extract_links(html, "https://example.com") == [("yes", "https://example.com/valid")]


def test_extract_links_skips_empty_text():
    html = '<a href="/page"></a><a href="/other">text</a>'
    assert extract_links(html, "https://example.com") == [("text", "https://example.com/other")]


def test_extract_links_nested_tags_inside_a():
    html = '<a href="/page"><span>nested</span> <b>text</b></a>'
    assert extract_links(html, "https://example.com") == [("nested text", "https://example.com/page")]


def test_extract_links_multiple_links_preserves_order():
    html = '<a href="/first">one</a><a href="/second">two</a><a href="/third">three</a>'
    result = extract_links(html, "https://example.com")
    assert result == [
        ("one", "https://example.com/first"),
        ("two", "https://example.com/second"),
        ("three", "https://example.com/third"),
    ]


def test_extract_links_fragment_only_href():
    html = '<a href="#section">jump</a>'
    assert extract_links(html, "https://example.com/page") == [("jump", "https://example.com/page#section")]


# ── reapply_links ──────────────────────────────────────────────────────────


def test_reapply_links_adds_link_to_plain_text():
    md = "visit example for info"
    links = [("example", "https://example.com")]
    result = reapply_links(md, links)
    assert result == "visit [example](https://example.com) for info"


def test_reapply_links_skips_already_present_link():
    md = "visit [example](https://example.com) for info"
    links = [("example", "https://example.com")]
    result = reapply_links(md, links)
    assert result == "visit [example](https://example.com) for info"


def test_reapply_links_skips_when_different_url():
    md = "visit [example](https://other.com) for info"
    links = [("example", "https://example.com")]
    result = reapply_links(md, links)
    assert result == "visit [example](https://other.com) for info"


def test_reapply_links_first_unlinked_occurrence():
    md = "example is great. visit example today"
    links = [("example", "https://example.com")]
    result = reapply_links(md, links)
    assert result == "[example](https://example.com) is great. visit example today"


def test_reapply_links_duplicate_text_skips_linked_occurrence():
    md = "[example](https://other.com) and example"
    links = [("example", "https://example.com")]
    result = reapply_links(md, links)
    assert result == "[example](https://other.com) and [example](https://example.com)"


def test_reapply_links_empty_markdown():
    assert reapply_links("", [("text", "https://example.com")]) == ""


def test_reapply_links_empty_links():
    assert reapply_links("some text", []) == "some text"


def test_reapply_links_multiple_links():
    md = "visit foo and bar"
    links = [("foo", "https://foo.com"), ("bar", "https://bar.com")]
    result = reapply_links(md, links)
    assert result == "visit [foo](https://foo.com) and [bar](https://bar.com)"


def test_reapply_links_text_with_special_regex_chars():
    md = "click me (yes) now"
    links = [("(yes)", "https://example.com")]
    result = reapply_links(md, links)
    assert result == "click me [(yes)](https://example.com) now"


def test_reapply_links_url_with_parenthesis():
    md = "check the page"
    links = [("page", "https://example.com/a(b)c")]
    result = reapply_links(md, links)
    assert result == "check the [page](https://example.com/a(b)c)"


def test_reapply_links_text_with_brackets():
    md = "read [the] guide"
    links = [("[the]", "https://example.com")]
    result = reapply_links(md, links)
    assert result == "read [[the]](https://example.com) guide"


def test_reapply_links_adjacent_links():
    md = "text here and there"
    links = [("here", "https://a.com"), ("there", "https://b.com")]
    result = reapply_links(md, links)
    assert result == "text [here](https://a.com) and [there](https://b.com)"


# ── Integration: extract + reapply round-trip ──────────────────────────────


def test_extract_and_reapply_round_trip():
    html = """
    <html>
    <body>
        <p>Read the <a href="https://example.com/docs">documentation</a> for details.</p>
        <p>Also check <a href="/blog">our blog</a>.</p>
    </body>
    </html>
    """.strip()
    links = extract_links(html, "https://example.com")
    assert links == [
        ("documentation", "https://example.com/docs"),
        ("our blog", "https://example.com/blog"),
    ]

    markdown = "Read the [documentation](https://example.com/docs) for details.\n\nAlso check our blog."
    result = reapply_links(markdown, links)
    assert result == "Read the [documentation](https://example.com/docs) for details.\n\nAlso check [our blog](https://example.com/blog)."
