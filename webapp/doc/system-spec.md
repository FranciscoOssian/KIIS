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
- KIIS Embedding Service (standalone Python FastAPI service for generating BGE embeddings used by the chat RAG system; runs on `localhost:8001`)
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

### Public Schema (planned)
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

### Kiis Schema (chat persistence, implemented)
Chat conversations and their metadata are stored in the `kiis` schema, sharing the same database instance:

- **`kiis.chats`** — Chat sessions with `user_id`, `title`, soft-delete via `deleted_at`, `metadata` JSONB.
- **`kiis.messages`** — Individual messages within a chat (`chat_id` FK, `role`, `content`, `metadata`).
- **`kiis.tool_calls`** — Tool execution records linked to messages (`message_id` FK, `tool_name`, `arguments` JSONB, `result`).
- **`kiis.message_embeddings`** — BGE embedding vectors for messages (`message_id` FK, `model`, `embedding vector(768)`). Used for semantic retrieval in the hybrid context manager.
- **`kiis.chat_summaries`** — Cached LLM-generated summaries of long conversations (`chat_id` FK, `summary` text). Avoids recomputation on repeated context building.

### ReWeb Schema (read-only from webapp)
Web document details are read from the `reweb.web_documents` and `reweb.web_document_embeddings` tables, managed externally by the ReWeb service.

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

The chat system is built on the Vercel AI SDK (v6), PostgreSQL persistence, URL-based routing, and a hybrid context management system with optional embedding-based RAG.

### 10.1 Layers

The architecture is divided into five layers:

- **Provider Registry** (`lib/llm/providers.ts`): provider-agnostic registry that supports 13 native SDK providers (`@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/mistral`, `@ai-sdk/cohere`, `@ai-sdk/xai`, `@ai-sdk/deepseek`, `@ai-sdk/groq`, `@ai-sdk/togetherai`, `@ai-sdk/fireworks`, `@ai-sdk/deepinfra`, `@ai-sdk/cerebras`, `@ai-sdk/perplexity`) plus any OpenAI-compatible provider as fallback. Provider configs are loaded from `configs.json` (id, label, apiKey, baseUrl, compatibility, models). API keys are stored directly in `configs.json` (not `.env`). `getModel(providerId?, modelId?)` returns a `LanguageModel` instance, reading the requested provider's config and resolving its SDK path via the `compatibility` field.

- **Tools** (`lib/llm/tools/`): tool definitions using the AI SDK `tool()` helper with Zod input schemas. Currently provides `reweb` (web-fetch via the ReWeb service) and `webSearch` (web search via a local SearXNG instance). Adding a new tool requires creating a definition in `lib/llm/tools/` and passing it to `streamText({tools})` in the route.

- **Chat API Route** (`app/api/chat/route.ts`): endpoint using `streamText()` with multi-step enabled (`stopWhen: stepCountIs(160)`). Persists user messages before LLM call and assistant responses on `onFinish`. Integrates the hybrid context manager for long conversations and auto-generates chat titles on the first message.

- **CRUD API Routes** (`app/api/chats/`, `app/api/messages/`, `app/api/tool-calls/`): RESTful endpoints for chat, message, and tool-call persistence using `postgres.js`. Support cursor-based pagination for listing.

- **UI** (`app/chats/[id]/page.tsx`, `app/page.tsx`, `components/chat/`):
  - `/chats/[id]` renders a specific chat with history loaded from the API.
  - `/` shows a placeholder when no chat is selected.
  - `ChatSidebar` (in root layout) provides navigation via `useRouter`.
  - `ChatInterface` uses `useChat` with `DefaultChatTransport` and loads historical messages via `setMessages()` on mount.

### 10.2 Persistence

All chat data is stored in the `kiis` PostgreSQL schema (shared database with ReWeb):

```
kiis.chats          → Chat sessions (user_id, title, soft-delete)
kiis.messages       → Messages per chat (role, content, metadata)
kiis.tool_calls     → Tool executions per message
kiis.message_embeddings  → BGE embedding vectors for RAG
kiis.chat_summaries → Cached LLM summaries for long conversations
```

The database client is `postgres.js` (`lib/db/index.ts`), initialized as a singleton with connection pooling.

Schema creation is managed via `npm run db:migrate` (`lib/db/migrate-runner.ts`), which runs `lib/db/migrate.ts`.

### 10.3 Streaming Protocol

The route uses `streamText()` from the AI SDK, which manages the entire streaming lifecycle. The response is returned via `result.toUIMessageStreamResponse()`, producing a standard `Response` that the AI SDK client (`useChat`) consumes natively. No manual SSE encoding is required.

### 10.4 Multi-Turn Loop

The AI SDK's `streamText()` with `tools` and `stopWhen: stepCountIs(160)` manages the multi-turn loop automatically. When the model returns tool calls, the SDK executes each tool, feeds the results back as a new step, and continues. The loop terminates when the model responds without tool calls or the step count limit is reached.

### 10.5 Provider Configuration

Providers are configured via `configs.json` (not tracked by git, `configs.example.json` serves as a template). The file is read-only at runtime by the server to seed the UI; user modifications made through the Settings panel are persisted in `localStorage` only.

Each provider entry in `configs.json`:

```json
{
  "id": "deepseek",
  "label": "DeepSeek",
  "apiKey": "sk-...",
  "baseUrl": "https://api.deepseek.com",
  "compatibility": "deepseek",
  "models": ["deepseek-chat", "deepseek-v4-flash"],
  "favoriteModels": ["deepseek-v4-flash"],
  "showOnlyFavoriteModels": false
}
```

- **apiKey**: stored directly in configs.json (`.gitignore` prevents commits). Can also use `.env` references for CI/deployment.
- **compatibility**: maps to the native SDK factory (`openai`, `anthropic`, `google`, `deepseek`, `groq`, `mistral`) or falls back to `createOpenAICompatible` for generic OpenAI-compatible endpoints.
- **models**: the full list of models known for this provider (fetched remotely or manually entered).
- **favoriteModels**: subset shown in the chat dropdown when `showOnlyFavoriteModels` is enabled.
- **showOnlyFavoriteModels**: if true, only `favoriteModels` appear in the model selector.

The default provider and model are specified at the top level:

```json
{
  "defaultProvider": "deepseek",
  "defaultModel": "deepseek-v4-flash"
}
```

These defaults are overwritten by the user's last selection (cached in `localStorage.kiis_selected_model`). No separate summarization model is used — the same `getModel()` default is used for all LLM calls.

### 10.5.1 Config API and UI

- **GET `/api/config`** — reads `configs.json` from disk, returns providers with supported status (hasApiKey, isNative, supported, warning). Used by the frontend on page load.
- **GET `/api/config/models?provider=id`** — fetches available models from the provider's `${baseUrl}/models` endpoint (authenticated with the provider's API key). Returns the merged list of remote + favorites.
- **`ConfigContext`** (`contexts/ConfigContext.tsx`) — React context that fetches `/api/config` on mount, merges `localStorage.kiis_provider_overrides` over the server config, and provides `providers`, `selected`, `saveConfig`, and `setSelected` to the component tree.
- **`SettingsPanel`** (`components/settings/SettingsPanel.tsx`) — full provider CRUD UI: add/remove providers, edit id/label/baseUrl/compatibility, manage model lists with star/favorite toggles, fetch remote models. Saves overrides to `localStorage.kiis_provider_overrides`.
- **`ChatInterface`** (`components/chat/ChatInterface.tsx`) — model selector dropdown with accordion per provider, search input, scrollable list, auto-hide when only one model. Honors `showOnlyFavoriteModels` + `favoriteModels` to filter the displayed model list.

### 10.6 URL Routing

Chat navigation uses Next.js App Router with two routes:

- `/` — Landing page, shows placeholder "Select or create a conversation".
- `/chats/[id]` — Loads a specific chat by UUID, fetches message history from the API.

The `ChatSidebar` uses `useRouter().push()` and `useParams()` for navigation. Creating or selecting a chat navigates to `/chats/[id]`, making the chat ID part of the URL and enabling direct links and browser navigation.

### 10.7 History Loading

When navigating to `/chats/[id]`, `ChatInterface` fetches messages from `/api/messages?chatId=...` on mount and populates the `useChat` hook via `setMessages()`. DB messages are converted to the AI SDK's `UIMessage` format with `role: "tool"` mapped to `"system"`.

### 10.8 Hybrid Context Manager (RAG + Summarization)

For long conversations exceeding the context budget (~64k tokens), the system uses a hybrid approach implemented in `lib/chat/context-manager.ts`:

1. **Recent Window**: The last 10 messages are always kept in full context.
2. **Summarization**: Older messages are summarized via the default LLM (`getOrCreateSummary`). Summaries are cached in `kiis.chat_summaries` to avoid recomputation.
3. **Semantic Retrieval**: The current user query is embedded via the KIIS Embedding Service, then compared (cosine similarity > 0.5) against stored `message_embeddings` to retrieve the top 5 most relevant historical messages.
4. **Hybrid Assembly**: The final context sent to the LLM is a combination of: system message with the summary → relevant historical snippets → most recent messages.

The embedding server is optional — all calls are wrapped in try/catch. If unavailable, the system falls back to just recent messages + summary.

### 10.9 Auto Title Generation

On the first user message of a chat (when `kiis.chats.title` is null), the `onFinish` callback in `/api/chat/route.ts` calls `generateText` to produce a concise title (max 6 words) and persists it directly in `kiis.chats`.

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

