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

* `/doc/`

  * Cross-service specifications and guides.
  * Contains `layers-spec.md` (the five evolution layers — Chat, Application Memory, Agents/Automations, Knowledge, Investment Intelligence — used as a decision algorithm to discover, prioritize, and choose the next steps of KIIS evolution).

Before making significant architectural, product, or domain decisions, consult these documents.

The product specification should be treated as the source of truth for product behavior.

The system specification should be treated as the source of truth for technical direction.

## Known Issues

### Chat Message Pagination - Scroll-Up Loading Not Implemented (TODO: Delete this section when fixed)

**Location:** `webapp/src/components/chat/ChatInterface.tsx:238`, `webapp/src/modules/chats/repository/message-repository.ts:26-49`, `webapp/src/app/api/messages/route.ts:33-48`

**Current state (checked 2026-07-31):** The original bug — initial load showing the 50 *oldest* messages — is **fixed**: `listMessages` orders by `timestamp DESC` and `/api/messages` reverses the result, so the UI displays the most recent messages (newest at the bottom). Remaining gap: scroll-up pagination is **not wired in the UI** — `ChatInterface.tsx` fetches `/api/messages` without a `cursor`, so chats with more than 50 messages only ever show the most recent 50 after refresh.

**Expected behavior:**
- Scroll-up should load older messages in batches using the `cursor`/`nextCursor` from `/api/messages`
- The limit should be visual only (for UI performance), not affect AI context building
- AI inference already works correctly by querying the DB directly via `listMessagesByChat` without limit

**Action when fixed:** Delete this "Known Issues" section from AGENTS.md.

### Missing Real Migration System for the kiis Schema (webapp)

**Location:** `webapp/src/shared/lib/postgres/migrate.ts`, `webapp/src/shared/lib/postgres/migrate-runner.ts`, `webapp/src/shared/lib/postgres/schema.sql`

**Issue:** The `kiis` schema (webapp) has **no versioned migration system**. `npm run db:migrate` only executes `CREATE TABLE IF NOT EXISTS` statements (a bootstrap script): it works on fresh databases but can never alter existing tables (add columns, change types/dimensions, create indexes). The `reweb` schema uses Alembic properly (`reweb/alembic/versions/`), but ReWeb must NOT own webapp migrations — each service manages its own schema.

**How it was handled during development (2026-07-31):** the dev database was reset manually, which was acceptable only because it held no important data yet:
```sql
DROP SCHEMA IF EXISTS reweb CASCADE;
DROP SCHEMA IF EXISTS kiis CASCADE;
```

**What to do (when needed):**
- Implement a lightweight versioned runner for the webapp: `kiis.migrations(id, name, applied_at)` bookkeeping table + numbered SQL/TS files under `webapp/src/shared/lib/postgres/migrations/`, executed in order by the tsx runner
- Treat `schema.sql` as documentation of the final state; every future schema change must be a versioned migration
- Future-proofing: consider `embedding vector` (unbounded) + per-model partial indexes so different embedding models/dimensions can coexist — the tables already store a `model` column

**Action when fixed:** Delete this "Known Issues" section from AGENTS.md.

<!-- BEGIN:nextjs-agent-rules -->
# Webapp: This is NOT the Next.js you know

For code inside the `/webapp` directory:
This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `webapp/node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->