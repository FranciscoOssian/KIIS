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
- ReWeb ingestion backend service (handles web URL fetching, cleaning, LLM extraction, and embedding generation via Ollama; saves to database under the `reweb` schema)
- Ollama server (runs local model `qwen3-embedding:0.6b` for all embedding generation)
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
- **`kiis.message_embeddings`** — Ollama embedding vectors for messages (`message_id` FK, `model`, `embedding vector(1024)`, model `qwen3-embedding:0.6b`). Used for semantic retrieval in the hybrid context manager.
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
kiis.message_embeddings  → Ollama embedding vectors for RAG (qwen3-embedding:0.6b)
kiis.chat_summaries → Cached LLM summaries for long conversations
```

The database client is `postgres.js` (`shared/lib/postgres/client.ts`), initialized as a singleton with connection pooling.

Schema creation is managed via `npm run db:migrate` (script in `shared/lib/postgres/migrate-runner.ts`). A `schema.sql` file is also maintained in the same directory for reference and future use.

**Module Structure Notes:**
- Modules (`chats`, `embeddings`, `summaries`) contain only business-specific logic
- Each module has: `types/`, `repository/`, `application/`
- Modules may have `infrastructure/` only for module-specific external services (e.g., `embeddings/infrastructure` for the embedding API client)
- Shared infrastructure (database, migrations) lives in `shared/lib/postgres/`

### 10.3 Architecture: Module-First Design

The webapp follows a **module-first architecture** where business capabilities are the primary structural boundary:

```
src/
├── modules/
│   ├── chats/                          # Main business capability: conversation management
│   │   ├── types/                      # Domain types (Chat, Message, ToolCall)
│   │   ├── repository/                 # SQL-only persistence layer
│   │   │   ├── chat-repository.ts
│   │   │   ├── message-repository.ts
│   │   │   └── tool-call-repository.ts
│   │   └── application/                # Business logic orchestration
│   │       ├── create-chat.ts
│   │       ├── create-message.ts
│   │       ├── build-context.ts        # Hybrid context building (summary + embeddings)
│   │       └── ...
│   │
│   ├── embeddings/                     # Shared capability: vector embeddings
│   │   ├── types/
│   │   ├── repository/
│   │   ├── infrastructure/             # External embedding service client
│   │   └── application/
│   │
│   └── summaries/                      # Shared capability: conversation summarization
│       ├── types/
│       ├── repository/
│       └── application/                # LLM-based summary generation
│
├── shared/                             # Domain-agnostic technical utilities
│   ├── utils/                          # cn() helper
│   ├── types/                          # Global types (SearxResponse)
│   ├── config/                         # Config file loading
│   └── lib/
│       ├── postgres/                   # Database client and migrations
│       │   ├── client.ts               # Postgres connection singleton
│       │   ├── index.ts                # Exports
│       │   ├── migrate.ts              # Schema migration script
│       │   ├── migrate-runner.ts       # Migration runner entry point
│       │   └── schema.sql              # Schema reference file
│       ├── llm.ts                      # LLM provider factory
│       ├── llm/tools/                  # Web search, ReWeb tools
│       └── remark/                     # Markdown processing
│
├── components/                         # UI components
├── contexts/                           # React contexts (ChatContext, ConfigContext)
└── app/                                # Next.js API routes and pages
```

**Key Principles:**
- **SQL is centralized** — All database queries live in `repository/` files within modules
- **Business logic is separated** — Application layer orchestrates repositories and infrastructure
- **Modules are self-contained** — Each module represents a business capability (chats, embeddings, summaries)
- **Shared layer is minimal** — Only truly domain-agnostic utilities exist in `shared/`

### 10.4 Layers

The architecture is divided into five layers:

- **Provider Registry** (`shared/lib/llm.ts`): provider-agnostic registry that supports 13 native SDK providers (`@ai-sdk/openai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@ai-sdk/mistral`, `@ai-sdk/cohere`, `@ai-sdk/xai`, `@ai-sdk/deepseek`, `@ai-sdk/groq`, `@ai-sdk/togetherai`, `@ai-sdk/fireworks`, `@ai-sdk/deepinfra`, `@ai-sdk/cerebras`, `@ai-sdk/perplexity`) plus any OpenAI-compatible provider as fallback. Provider configs are loaded from `configs.json` (id, label, apiKey, baseUrl, compatibility, models). API keys are stored directly in `configs.json` (not `.env`). `getModel(providerId?, modelId?)` returns a `LanguageModel` instance, reading the requested provider's config and resolving its SDK path via the `compatibility` field.

- **Tools** (`shared/lib/llm/tools/`): tool definitions using the AI SDK `tool()` helper with Zod input schemas. Currently provides `reweb` (web-fetch via the ReWeb service) and `webSearch` (web search via a local SearXNG instance). Adding a new tool requires creating a definition in `shared/lib/llm/tools/` and passing it to `streamText({tools})` in the route.

- **Chat API Route** (`app/api/chat/route.ts`): endpoint using `streamText()` with multi-step enabled (`stopWhen: stepCountIs(160)`). Persists user messages before LLM call and assistant responses on `onFinish`. Integrates the hybrid context manager from `modules/chats/application/build-context.ts` for long conversations and auto-generates chat titles on the first message.

- **CRUD API Routes** (`app/api/chats/`, `app/api/messages/`, `app/api/tool-calls/`): RESTful endpoints for chat, message, and tool-call persistence, using application services from `modules/chats/application/`. Support cursor-based pagination for listing.

- **UI** (`app/chats/[id]/page.tsx`, `app/page.tsx`, `components/chat/`):
  - `/chats/[id]` renders a specific chat with history loaded from the API.
  - `/` shows a placeholder when no chat is selected.
  - `ChatSidebar` (in root layout) provides navigation via `useRouter`.
  - `ChatInterface` uses `useChat` with `DefaultChatTransport` and loads historical messages via `setMessages()` on mount.

### 10.4.1 Hybrid Context Manager (RAG + Summarization)

For long conversations exceeding the context budget (~64k tokens), the system uses a hybrid approach implemented in `modules/chats/application/build-context.ts`:

1. **Recent Window**: The last 60 messages are always kept in full context.
2. **Summarization**: Older messages are summarized via the default LLM (`getOrCreateSummary`). Summaries are cached in `kiis.chat_summaries` to avoid recomputation.
3. **Semantic Retrieval**: The current user query is embedded via Ollama API (`qwen3-embedding:0.6b` model, 1024 dimensions), then compared (cosine similarity > 0.5) against stored `message_embeddings` to retrieve the top 10 most relevant historical messages.
4. **Hybrid Assembly**: The final context sent to the LLM is a combination of: system message with the summary → relevant historical snippets → most recent messages.

The Ollama server is optional — all calls are wrapped in try/catch. If unavailable, the system falls back to just recent messages + summary.

### 10.5 Auto Title Generation

On the first user message of a chat (when `kiis.chats.title` is null), the `onFinish` callback in `/api/chat/route.ts` calls `generateText` to produce a concise title (max 6 words) and persists it directly in `kiis.chats`.

### 10.6 Chat Rename API

The `PUT /api/chats/{id}` endpoint supports updating both `title` and `metadata` via `COALESCE`-based partial updates (only non-null fields are overwritten). The `ChatContext` exposes a `renameChat(chatId, title)` function that calls this endpoint. Note: the rename function exists in context but is not yet wired to a manual rename UI control in the sidebar.

### 10.7 Context Window / Token Tracking UI

A circular context usage indicator displayed in the chat footer area. The `Context` component (`components/ai-elements/context.tsx`) shows:

- **Percentage**: ratio of `usedTokens` / `maxTokens`, displayed as a circular SVG progress ring with a percentage label.
- **Token counts**: compact display of used vs max tokens.
- **Cost breakdown**: hover card with per-token cost details (input, output, reasoning, cache) computed via the `tokenlens` library using the model ID and token usage. Shows total cost in USD in the footer.

The component is conditionally rendered in `ChatInterface` only when both `contextWindow` metadata (from provider config) and `usage.totalTokens` (from the last message's metadata) are available:

```
providers.find(p => p.id === selected.provider)?.modelMetadata?.[selected.model]?.contextWindow
messages.at(-1)?.metadata?.usage?.totalTokens
```

Sub-components: `ContextTrigger` (percentage + icon), `ContextContent`, `ContextContentHeader` (progress bar), `ContextContentBody` (token line items), `ContextContentFooter` (total cost).

### 10.8 Message Rendering

Messages and reasoning sections are rendered via the **Streamdown** library with four plugins:

- **cjk** (`@streamdown/cjk`): Chinese/Japanese/Korean text handling.
- **code** (`@streamdown/code`): syntax-highlighted code block rendering.
- **math** (`@streamdown/math`): LaTeX math notation rendering.
- **mermaid** (`@streamdown/mermaid`): Mermaid diagram rendering.

Both `MessageResponse` (in `message.tsx`) and `ReasoningContent` (in `reasoning.tsx`) use `Streamdown` with these plugins for rich, streaming markdown display.

Additionally, a **unified/remark markdown processing pipeline** (`shared/lib/remark/processMd.ts`) is available for non-streaming markdown: `remarkParse` → `remarkGfm` → `remarkMath` → `remarkRehype` → `rehypeSanitize` → `rehypeStringify`. This provides GFM tables/strikethrough, LaTeX math, and sanitization for static markdown content.

### 10.9 Code Block Rendering

Code blocks are rendered with **Shiki** syntax highlighting (`components/ai-elements/code-block.tsx`). Features include:

- Async highlighting with synchronous fallback (progressive rendering via subscriber pattern).
- Language selector dropdown.
- Copy-to-clipboard button.
- Line numbers toggle.
- Code block headers/titles/filenames.
- Highlighter caching per language for performance.

Used inside tool input/output rendering for JSON display (`ToolInput`, `ToolOutput` in `tool.tsx`).

### 10.10 Reasoning Display

AI "thinking" / reasoning parts are rendered in a collapsible section (`components/ai-elements/reasoning.tsx`). Behavior:

- **Auto-open**: the reasoning section opens automatically when the model starts streaming reasoning tokens.
- **Auto-close**: the section collapses 1 second after streaming ends.
- **Duration tracking**: seconds are measured from stream start to finish; displayed as "Thought for X seconds" (or "Thinking..." with a shimmer animation during streaming).
- **Rich content**: reasoning text is rendered via Streamdown with cjk, code, math, and mermaid plugins.

### 10.11 Tool Call Visualization

Tool calls are rendered via the `Tool` component system (`components/ai-elements/tool.tsx`). Seven tool states are visualized with appropriate icons and status badges:

1. `input-streaming` — tool is receiving streaming input arguments.
2. `input-available` — all input arguments are available.
3. `output-available` — tool has completed with a result.
4. `output-error` — tool execution resulted in an error.
5. `output-denied` — tool execution was denied (e.g., user rejected).
6. `approval-requested` — tool is awaiting user approval to execute.
7. `approval-responded` — user has responded to the approval request.

Tool inputs are JSON-formatted via `CodeBlock`; outputs handle both React elements and raw JSON/string data. Multi-step tool calls are separated by step divider UI elements in `ChatInterface`.

### 10.12 Message Branching

The `MessageBranch` component system (`components/ai-elements/message.tsx`) supports alternate-response navigation where users can browse different AI response branches for the same prompt:

- `MessageBranchSelector` — navigation bar with previous/next buttons and "1 of N" indicator.
- `MessageBranchPrevious` / `MessageBranchNext` — navigation buttons.
- `MessageBranchPage` — current page display.

Branch state is managed via React context tracking the current branch index, total branches, and navigation callbacks.

### 10.13 File Attachment System

A comprehensive file attachment system across `components/ai-elements/prompt-input.tsx` and `components/ai-elements/attachments.tsx`:

- **Local attachments**: files selected via file picker or drag-and-drop.
- **Provider-level attachments**: files managed by the AI provider (e.g., uploaded images processed server-side).
- **Source document attachments**: `SourceDocumentUIPart` referenced sources from tool results (e.g., ReWeb fetched documents).
- **Drag-and-drop**: both form-level and opt-in global document-level listeners.
- **Clipboard paste**: image paste support from clipboard.
- **File validation**: `maxFiles`, `maxFileSize`, and `accept` (MIME type) constraints.
- **Rendering variants**: grid, inline, and list display modes.
- **Hover card preview**: attachment preview via hover card.
- **Blob URL lifecycle**: automatic creation and cleanup of object URLs.

The `PromptInputProvider` lifts attachment state outside of `PromptInput` for external control, allowing the chat interface to manage attachments independently of the input component.

### 10.14 Screenshot Capture

The `PromptInputActionAddScreenshot` component (`components/ai-elements/prompt-input.tsx`) allows users to capture a screenshot via the browser's `getDisplayMedia` API:

1. Requests screen capture via `navigator.mediaDevices.getDisplayMedia()`.
2. Draws the captured stream onto a canvas element.
3. Exports as PNG with a timestamped filename.
4. Adds the PNG as a file attachment to the prompt.

### 10.15 Conversation Export

The `ConversationDownload` component (`components/ai-elements/conversation.tsx`) renders a download button that exports the entire conversation as a Markdown file:

1. Converts all `UIMessage` objects to markdown via `messagesToMarkdown()` (role labels + content).
2. Creates a `Blob` with markdown MIME type.
3. Triggers a browser download as `conversation.md`.
4. Cleans up the object URL after download.

Displayed in `ChatInterface` when `messages.length > 0`.

### 10.16 Suggested Prompts

When a chat has no messages, predefined suggestion buttons are displayed:

- **Chat interface** (`ChatInterface.tsx`): "What companies are in my portfolio?", "Search for recent news about NVDA", "Summarize my investment thesis on Apple".
- **Landing page** (`app/page.tsx`): "Show me my portfolio overview", "Search for news about my holdings", "Analyze my investment thesis on AAPL".

Rendered as horizontal scrollable pill buttons via `Suggestion` / `Suggestions` components.

### 10.17 Web Search Formatting

The `webSearch` tool formats SearXNG JSON responses into compact markdown via `searxToCompactMarkdown()` (`shared/lib/llm/tools/web-search.ts`):

- Numbered results with title, URL, and snippet.
- Snippets clipped to 180 characters max.
- Portuguese time expression cleanup (e.g., "ha 2 dias" normalized).

---

## 11) Search and Research
The system should support:
- web search,
- document search (leveraging Ollama embeddings stored in `reweb.web_document_embeddings` for semantic matches),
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

