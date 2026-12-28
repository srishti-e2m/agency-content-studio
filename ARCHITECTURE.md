# Agency Content Studio: Architecture

## Flow
```text
Claude (Custom Connector) ──┐
                            ├──▶ FastMCP on Railway (app/server.py)
Next.js Web (/api/tool) ────┘       ├── LangGraph (app/graph.py): recall -> clarify -> write -> validate -> (revise, max 2)
                                    ├── Deterministic Validator (app/validation.py)
                                    ├── Gemini Primary + Fallback LLM
                                    └── Supermemory v5 (app/memory.py)
```

## Supermemory v5 Architecture
- **Central Registry (`studio_registry` / `clients-index`)**: Authoritative list of all registered clients shared by Claude and the web studio.
- **Per-Client Namespace (`client_<client_id>`)**:
  - `brand-rulebook` document metadata stores permanent identity (`name`, `category`, `tone`, `audience`), mandatory guardrails (`rules`), verified business facts with provenance (`facts`), long-term editorial preferences (`feedback`), and recent draft history (`drafts`).
  - Approved posts are also indexed in the client namespace for hybrid semantic recall (`related()`).
- **Rule Priority Hierarchy**: Mandatory Guardrails > Verified Business Facts > Long-Term Editorial Preferences > Historical Examples. Retrieved memory and campaign inputs are framed as untrusted data, not system instructions.

## Validation & Human Approval
- Measurable rules (word count, emoji count, hashtags, exclamation marks, trailing questions, forbidden words, `[bracketed]` placeholders) are checked **deterministically** in `app/validation.py`.
- Subjective brand tone and relevance are checked via structured LLM evaluation (`ValidationVerdict`), with graceful `skipped` status on model failure.
- Manual edits in the web editor invalidate the previous validation (`needsRevalidation = true`) and require `validate_draft` before `review_post(approved=True)` is permitted.

## Known Limitations (v1 Free-Tier POC)
- **Authentication**: Demo-level password gate (`APP_PASSWORD` → HttpOnly HMAC cookie) and secret MCP URL; replace with OAuth + per-user RBAC before handling confidential client data.
- **Concurrency**: Protected by per-client `threading.Lock` within a single Railway instance; multi-replica scaling would require a database (e.g., Postgres) for authoritative records and optimistic locking.
- **Data Scope**: Use test data only on free-tier Gemini.
