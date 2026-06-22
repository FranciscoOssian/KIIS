# KIIS — System Specification

## 1) System Role
KIIS is a web application that implements the product spec through:
- data ingestion (using the external ReWeb service for web URLs),
- document parsing (local PDF/CSV uploads),
- web research,
- portfolio ingestion,
- entity extraction,
- knowledge storage,
- LLM-assisted interpretation,
- and UI rendering.

The system exists to support the product’s visible experience and its hidden knowledge engine.

---

## 2) System Boundaries

### Internal (KIIS WebApp)
- Web app UI
- Dashboard pages
- Chat interface
- Search and research tools
- Local file parser (PDF/CSV)
- Canonical data store (public schema)
- Knowledge graph / relationship store
- Analysis and synthesis pipeline
- User feedback capture
- Watch/alert logic

### External
- ReWeb ingestion backend service (handles web URL fetching, cleaning, LLM extraction, BGE embedding, and saving to the database under the `reweb` schema)
- Market and public web sources
- Company IR pages
- Public filings and reports
- LLM providers
- Search APIs or scraping tools when needed

---

## 3) Architecture Principles
- Use deterministic code for calculations, scoring, and persistence rules.
- Use LLMs for extraction, interpretation, summarization, hypothesis generation, and synthesis.
- Keep raw evidence separate from derived knowledge.
- Treat every important claim as evidence-backed and source-aware.
- Avoid making all decisions fully rigid at the schema level; allow the knowledge model to grow.
- Optimize for selective depth, not equal treatment for every company.

---

## 4) Core Runtime Loop
1. **Receive input**
   - user question,
   - uploaded PDF/CSV, or other file type,
   - web page URL (delegated to ReWeb `POST /restruct`),
   - web event,
   - watch trigger,
   - or manual research action.

2. **Normalize input**
   - For web URLs: Normalization and extraction are performed by ReWeb, saving to `reweb.web_documents` and `reweb.web_document_embeddings`.
   - For local documents: extract text, identify entities, capture metadata, map source to canonical forms.

3. **Persist evidence**
   - store original content,
   - store provenance,
   - store timestamps and origin.

4. **Derive knowledge**
   - create or update companies, events, insights, hypotheses, theses, connections, and watch items.
   - compute confidence and relevance.
   - link new evidence to prior knowledge.

5. **Render experience**
   - dashboard,
   - company page,
   - opportunity page,
   - thesis page,
   - event timeline,
   - or chat response.

---

## 5) Data Model Direction
The system should support these core objects in the `public` schema:
- User
- Portfolio
- Holding
- Company
- Sector
- Event
- Document (local uploads)
- Source
- Observation
- Insight
- Analysis
- Hypothesis
- Thesis
- Connection
- Confidence
- WatchItem
- Alert

Web document details are read from the `reweb.web_documents` and `reweb.web_document_embeddings` tables, which share the same database instance.

---

## 6) Relationship Model
KIIS should treat knowledge as a network.

Relationships may connect:
- company ↔ event
- event ↔ event
- company ↔ company
- thesis ↔ company
- thesis ↔ event
- sector ↔ company
- portfolio ↔ company
- hypothesis ↔ evidence
- insight ↔ source

Each connection should carry:
- explanation text,
- evidence references,
- confidence score,
- last validated time,
- optional support or contradiction signals.

Connections may strengthen, weaken, or become stale over time. They should not be binary only.

---

## 7) Knowledge Retention Policy
The system should keep more than just final answers.

It should be able to store:
- raw evidence,
- extracted facts,
- durable insights,
- useful hypotheses,
- thesis history,
- and connection history where relevant.

But it should avoid storing pure noise forever.

A useful rule is:
- keep what supports future decisions,
- keep what can be reused,
- discard what is neither reusable nor informative.

---

## 8) Ranking and Prioritization
The system should compute prioritization signals for:
- companies,
- events,
- theses,
- connections,
- watch items,
- and user attention candidates.

Possible signals:
- confidence,
- recency,
- evidence count,
- portfolio relevance,
- centrality in the knowledge network,
- repeated mention,
- and explicit user interest.

The ranking is a support mechanism, not a truth engine.

---

## 9) LLM Usage Strategy
LLMs should be used by task type and context budget.

Recommended task classes:
- extraction,
- classification,
- summarization,
- question answering,
- business interpretation,
- risk analysis,
- adversarial review,
- synthesis,
- conversational explanation.

General rule:
- cheap/small model for extraction and narrowing,
- stronger model for synthesis and critical reasoning,
- deterministic code for numeric and stateful logic.

Subtasks or subagents can be used, but they must have narrow roles and bounded context.

---

## 10) Chat Architecture

The chat system is built on the Vercel AI SDK, which handles streaming, multi-turn tool loops, and client-side state management.

### 10.1 Layers

The architecture is divided into four layers:

- **Provider Registry** (`lib/llm/providers.ts`): central registry for LLM providers (DeepSeek, Qwen, NVIDIA). Each provider is configured via environment variables and returns a `LanguageModel` instance via `getModel()`.
- **Tools** (`lib/llm/tools/`): tool definitions using the AI SDK `tool()` helper with Zod input schemas. Currently provides `reweb` (web-fetch via the ReWeb service) and `webSearch` (web search via a local SearXNG instance). Adding a new tool requires creating a definition in `lib/llm/tools/` and passing it to `streamText({tools})` in the route.
- **Route** (`app/api/chat/route.ts`): thin endpoint using `streamText()` with multi-step enabled (`stopWhen: stepCountIs(5)`). Delegates model selection to `getModel()`, tool execution to the SDK, and returns a streaming response via `toUIMessageStreamResponse()`.
- **UI** (`app/page.tsx`): client component using `useChat` from `@ai-sdk/react` with `DefaultChatTransport`. Renders text parts through `processMd` (remark/rehype markdown pipeline).

### 10.2 Streaming Protocol

The route uses `streamText()` from the AI SDK, which manages the entire streaming lifecycle. The response is returned via `result.toUIMessageStreamResponse()`, producing a standard `Response` that the AI SDK client (`useChat`) consumes natively. No manual SSE encoding is required.

### 10.3 Multi-Turn Loop

The AI SDK's `streamText()` with `tools` and `stopWhen: stepCountIs(5)` manages the multi-turn loop automatically. When the model returns tool calls, the SDK executes each tool, feeds the results back as a new step, and continues. The loop terminates when the model responds without tool calls or the step count limit is reached.

### 10.4 Provider Configuration

Providers are configured via environment variables and registered in `lib/llm/providers.ts`. The default provider is selected via `DEFAULT_LLM_PROVIDER` (defaults to `"deepseek"`). Each provider supports its own set of env vars:

- **DeepSeek**: `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL` (default: `deepseek-v4-flash`)
- **Qwen**: `QWEN_API_KEY`, `QWEN_API_BASE_URL`, `QWEN_MODEL` (default: `qwen-max`)
- **NVIDIA**: `NVIDIA_API_KEY`, `NVIDIA_API_BASE_URL`, `NVIDIA_MODEL` (default: `meta/llama-3.1-8b-instruct`)

---

## 11) Search and Research
The system should support:
- web search,
- document search (leveraging BGE embeddings stored in `reweb.web_document_embeddings` for semantic matches),
- source tracing,
- cross-checking claims,
- and iterative research.

Important: search results should not become knowledge automatically without curation and extraction.

---

## 12) User-Facing vs Internal View

### User-facing
- dashboard
- portfolio summary
- company page
- thesis page
- event timeline
- opportunity feed
- chat

### Internal
- raw evidence
- extraction logs
- confidence scores
- ranking signals
- connection weights
- model outputs
- feedback history

The product should expose meaning first and machinery second.

---

## 13) Input Channels
The system should support:
- PDF upload,
- CSV upload,
- manual entry,
- web fetch (via ReWeb),
- search-triggered data collection,
- and chat-driven research.

---

## 14) Storage Direction
The system should preserve:
- raw inputs,
- canonical entities,
- derived insights,
- graph edges,
- analysis history,
- and user feedback.

The storage design should make it possible to revisit old reasoning without redoing every investigation.

---

## 15) Cost Control
The system should aggressively avoid repeated work:
- cache parsing,
- cache fetches (delegated to ReWeb URL deduplication),
- cache summarization,
- cache extraction,
- and avoid reprocessing unchanged sources.

Research should be progressive:
- fast filter,
- deeper review for promising items,
- full analysis only where justified.

---

## 16) Error Handling and Confidence
The system should never present uncertain outputs as certainty.

Important/core claims should ideally include:
- sources,
- explanation,
- confidence,
- and recency.

If a result is weak or ambiguous, the system should say so.
