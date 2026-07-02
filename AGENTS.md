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

### Hybrid Context Engineering Bug (TODO: Delete this section when fixed)

**Location:** `webapp/src/modules/chats/application/build-context.ts`

**Issue:** The hybrid context feature (RAG + summarization for long conversations) is not working correctly. The user identified incorrect behavior during the module-first refactoring review.

**Decision:** This issue was intentionally left unfixed to separate the refactoring problem from the bug fix. The refactoring focused on architecture (centralizing SQL, module-first design), and the context engineering bug should be addressed in a dedicated fix iteration.

**What to check:**
- Context building logic in `build-context.ts`
- Embedding retrieval in `modules/embeddings/`
- Summary generation in `modules/summaries/`
- Token count threshold (64000) and recent message count (10)

**Action when fixed:** Delete this "Known Issues" section from AGENTS.md.

<!-- BEGIN:nextjs-agent-rules -->
# Webapp: This is NOT the Next.js you know

For code inside the `/webapp` directory:
This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `webapp/node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->