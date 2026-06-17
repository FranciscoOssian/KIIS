# ReWeb — Product Specification

## 1) Product in One Sentence
ReWeb is a secure, automated web-document ingestion service that fetches raw web pages, purges noise, extracts structured markdown + rich metadata via LLMs, generates semantic vector embeddings, and stores them in a shared database to power KIIS's investment intelligence.

---

## 2) Problem Statement
Investment research requires reading many web articles, reports, and filings. However:
- **Noise**: Web pages are bloated with ads, navigation bars, tracking scripts, and stylesheets, which clutter reader views and consume excessive LLM context tokens.
- **Lost Context**: Converting HTML to clean, readable text is hard to do consistently.
- **LLM Cost & Bottlenecks**: Sending raw or semi-clean HTML directly to LLMs is expensive, slow, and unreliable.
- **Searchability Gap**: Raw text is not searchable by concept, theme, or semantic intent without embedding vectors.

ReWeb reduces the operational cost of ingestion by converting any web page into standard, clean, highly searchable investment intelligence.

---

## 3) What ReWeb Is
ReWeb is a backend service designed to own the document pre-processing and embedding lifecycle. It provides:
- Clean HTML-to-Markdown conversions.
- Automated document classification (e.g., article vs. report vs. press release) and tag extraction.
- Automatic extraction of publication dates, authors, sentiment, and key entities.
- BGE semantic embedding vectors.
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
A dense vector representation of the document's markdown content, used to enable semantic search, company-topic correlation, and recommendation features inside KIIS.

### 6.3 URL Normalization
The process of cleaning a web address to establish a single, unique identifier for a piece of content, preventing redundant processing.

---

## 7) Key Product Requirements

### 7.1 Automatic Deduplication
If the system is asked to ingest `https://site.com/article?utm_source=twitter` and it has already ingested `https://site.com/article`, it must instantly return the existing record instead of fetching, cleaning, calling the LLM, or generating embeddings again.

### 7.2 Strict HTML Cleaning
Math symbols and MathML annotations must be preserved and converted into clean LaTeX inline blocks. Ads, footers, headers, nav panels, and tracking tags must be strictly purged before the LLM sees the content.

### 7.3 Schema Coexistence
ReWeb must store its tables in the same PostgreSQL database as KIIS but kept completely separate inside a `reweb` schema to prevent name collisions and ease database backups.

### 7.4 Secure Communication
Because it is exposed to the internet to allow remote ingestion, all modifying routes require a secure Bearer Token.
