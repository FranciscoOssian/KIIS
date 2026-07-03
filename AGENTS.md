<!-- BEGIN:project-context -->
# KIIS Project Context

This repository contains the KIIS (Knot Intelligent Investment System) project.

KIIS is a personal investment intelligence system focused on helping investors:

* discover opportunities,
* understand companies,
* understand portfolio context,
* preserve investment reasoning,
* connect events, evidence, hypotheses, and theses,
* and build a reusable knowledge network over time.

## Documentation

Project documentation is organized per service:

* `/webapp/doc/`

  * KIIS specific specifications and guides.
  * Contains `prod-spec.md` (product vision, goals, concepts, and business behavior) and `system-spec.md` (architecture, data models, pipelines, and storage).

* `/reweb/doc/`

  * ReWeb specific specifications and guides.
  * Contains `prod-spec.md` (purpose, deduplication), `system-spec.md` (database tables, pipeline flow), and `walkthrough.md` (operational run guide, API typescript client examples, deploy).
  * The ReWeb service is built with **FastAPI**, therefore its API schema can be explored via the standard OpenAPI endpoint at **`[reweb-url]/openapi.json`**, which exposes all available routes, schemas, and request/response types.

* `/embedding/doc/`

  * KIIS Embedding Service specifications and guides.
  * Contains `prod-spec.md` (purpose, consumers), `system-spec.md` (API, configuration), and `walkthrough.md` (setup, run, verify).
  * Local BGE embedding service used by the webapp chat RAG system.

Before making significant architectural, product, or domain decisions, consult these documents.

The product specification should be treated as the source of truth for product behavior.

The system specification should be treated as the source of truth for technical direction.

## Known Issues

### Chat Message Pagination - UI Loading Limited to 50 Messages (TODO: Delete this section when fixed)

**Location:** `webapp/src/modules/chats/repository/message-repository.ts:26-48`, `webapp/src/app/api/messages/route.ts:38-45`

**Issue:** The chat UI only loads up to 50 messages on initial page load due to hardcoded limit in the `/api/messages` endpoint. When a chat has more than 50 messages, older messages are not displayed after refresh, even though they exist in the database and are correctly used during AI inference (the API chat endpoint queries the DB directly via `listMessagesByChat` without limit).

**Current behavior:**
- `listMessages` repository function uses `ORDER BY timestamp ASC` with cursor-based pagination
- Default limit is 50 in the `/api/messages` route
- Pagination is designed for scroll-loading but not implemented correctly
- UI shows only the first 50 oldest messages instead of the most recent ones

**Expected behavior:**
- Initial load should display the most recent messages (bottom-up, showing latest at the bottom)
- Scroll-up should trigger loading of older messages in batches
- The limit should be visual only (for UI performance), not affect AI context building
- AI inference already works correctly by querying DB directly without this limit

**What to fix:**
- Change pagination to load most recent messages first (reverse order)
- Implement proper infinite scroll that loads older messages when scrolling up
- Ensure UI message loading is independent from AI context building
- Consider removing message sending to API entirely since AI context is built from DB

**Action when fixed:** Delete this "Known Issues" section from AGENTS.md.

<!-- BEGIN:nextjs-agent-rules -->
# Webapp: This is NOT the Next.js you know

For code inside the `/webapp` directory:
This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `webapp/node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->