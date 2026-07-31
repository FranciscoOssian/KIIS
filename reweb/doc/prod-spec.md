# ReWeb — Product Specification

## 1) Product in One Sentence
ReWeb is a secure, automated web-document ingestion service that fetches raw web pages, extracts structured markdown + rich metadata via deterministic extraction (Trafilatura + Markdownify), generates semantic vector embeddings via Ollama (`qwen3-embedding:0.6b`), and stores them in a shared database to power KIIS's investment intelligence.

---

## 2) Problem Statement
Investment research requires reading many web articles, reports, and filings. However:
- **Noise**: Web pages are bloated with ads, navigation bars, tracking scripts, and stylesheets, which clutter reader views and consume excessive LLM context tokens.
- **Lost Context**: Converting HTML to clean, readable text is hard to do consistently.
- **Fetch Reliability**: Many sites block automated requests or require JavaScript rendering, making naive fetching unreliable.
- **Searchability Gap**: Raw text is not searchable by concept, theme, or semantic intent without embedding vectors.

ReWeb reduces the operational cost of ingestion by converting any web page into standard, clean, highly searchable investment intelligence.

---

## 3) What ReWeb Is
ReWeb is a backend service designed to own the document pre-processing and embedding lifecycle. It provides:
- Clean HTML-to-Markdown conversions via Trafilatura (deterministic extraction) and Markdownify.
- Metadata extraction from HTML `<head>` tags (title, description, publication date, author, document type, language).
- Automatic image tag normalization for clean markdown output.
- Firecrawl fallback for blocked or JS-heavy pages.
- Ollama semantic embedding vectors (`qwen3-embedding:0.6b`, 1024 dims).
- Strict deduplication based on canonical URLs and content hashes.

---

## 4) What ReWeb Is Not
ReWeb is NOT:
- A user interface (it has no dashboard, chat window, or page renderer).
- A scheduler or web crawler (it does not proactively crawl the web; it only processes URLs submitted to it).
- A multi-tenant SaaS.

---

## 5) Target Consumer
The sole direct client of ReWeb is the **KIIS (Knot Intelligent Investment System) application**. When a user pastes a URL or uploads a web link in KIIS, the KIIS server calls ReWeb to turn that URL into structured knowledge.

---

## 6) Core Concepts

### 6.1 Web Document
A generic entity representing any parsed web page. It contains standard readable columns (title, markdown, summary), taxonomic flags (document type, categories, language, published date), and raw extensible metadata.

### 6.2 Embedding
A dense vector representation of the document's markdown content, used to enable semantic search, company-topic correlation, and recommendation features inside KIIS. Generated via Ollama server (`qwen3-embedding:0.6b`, 1024 dimensions).

### 6.3 URL Normalization
The process of cleaning a web address to establish a single, unique identifier for a piece of content, preventing redundant processing.

### 6.5 Adaptive TTL Cache

The cache is not permanent. Each document has a **TTL (time-to-live)** — an `Interval` value that determines how long the cached content is considered valid. `expires_at` is computed as `updated_at + ttl` and is **not** persisted; it is calculated at response time.

Key concepts:
- **`updated_at`**: Changes whenever the document content actually changes.
- **`last_checked_at`**: Records the last time the URL was actually fetched and checked against its source — can advance even when content hasn't changed.
- **Adaptive behavior**:
  - Content changes → TTL is halved (minimum 15 minutes).
  - Content unchanged → TTL is doubled (maximum 30 days).
  - Initial TTL for new documents: 1 hour.

The service calls the Ollama API to generate embeddings for the extracted markdown content.

### 6.6 Firecrawl Fallback
An alternative fetch mechanism used when direct HTTP fetching fails (e.g., due to bot detection or rate limiting). Firecrawl returns raw HTML which is then processed through the same extraction pipeline, ensuring consistent output quality. Firecrawl's own markdown generation is intentionally not used.

---

## 7) Key Product Requirements

### 7.1 Automatic Deduplication
If the system is asked to ingest `https://site.com/article?utm_source=twitter` and it has already ingested `https://site.com/article`, it must check its cache:
- If the cached record is **still valid** (within TTL), instantly return the existing record instead of fetching, extracting, or generating embeddings again (`cached=true`).
- If the cached record has **expired** (past TTL), re-fetch the URL, compare content, and return with `cached=false`.

### 7.2 Deterministic Content Extraction
Content extraction is performed using Trafilatura (deterministic, no LLM cost) followed by image normalization and Markdownify conversion. This ensures consistent, reproducible output without depending on LLM availability or cost.

### 7.3 Fetch Reliability
The service must gracefully handle sites that block automated requests. When direct fetching fails and Firecrawl is configured, the system should automatically fall back to Firecrawl, respecting free-tier rate limits (10 RPM, 2 concurrent requests).

### 7.4 Schema Coexistence
ReWeb must store its tables in the same PostgreSQL database as KIIS but kept completely separate inside a `reweb` schema to prevent name collisions and ease database backups.

### 7.5 Secure Communication
Because it is exposed to the internet to allow remote ingestion, all modifying routes require a secure Bearer Token.
