# Agency Content Studio

A brand-aware content studio for digital agencies, built with **LangGraph**, **Supermemory v5**, **FastMCP**, **Gemini**, and **Next.js**.

## Business Problem & Solution
Agencies manage many clients at once, and brand tone, compliance rules, and past client feedback are easily forgotten between chats. Agency Content Studio gives each client an isolated memory namespace, enforces deterministic and AI brand checks before approval, and works across both **Claude** (via MCP) and a **Next.js web workspace**.

## Architecture
- **Backend (`app/`)**: FastMCP server (`app/server.py`) deployed on Railway, orchestrating a LangGraph workflow (`app/graph.py`), deterministic rule validation (`app/validation.py`), and Supermemory v5 (`app/memory.py`).
- **Frontend (`web/`)**: Next.js App Router workspace (`web/app/`) communicating with the same Railway MCP server via `/api/tool`, protected by an HttpOnly HMAC session cookie (`/api/auth`).

### MCP Tools (`app/server.py`)
- `list_clients()` — List all clients from the central `studio_registry` namespace.
- `add_client(client_id, name, tone, audience, rules, category="", overwrite=True)` — Create or update a client profile with duplicate-client protection (`overwrite=False`).
- `create_post(client_id, request, platform="general", content_type="social post", objective="engagement", campaign_details="")` — Run LangGraph (`recall -> clarify -> write -> validate -> revise`).
- `validate_draft(client_id, draft, request="", platform="general", campaign_details="")` — Re-validate a manually edited draft before approval.
- `review_post(client_id, draft, approved, feedback="", fact="", fact_source="client brief", platform="general")` — Save approval, long-term editorial preference (`feedback`), or verified business fact (`fact`), blocking unresolved `[bracketed]` placeholders.
- `get_client(client_id)` — Fetch full brand profile, facts, feedback, and draft history.
- `remove_feedback(client_id, feedback)` — Delete one remembered editorial preference.

## Local Setup

### 1. Backend (Python)
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt pytest
copy .env.example .env   # fill in GOOGLE_API_KEY, SUPERMEMORY_API_KEY, MCP_SECRET
python -m pytest         # offline test suite
python check_setup.py    # optional live smoke test (uses setup-smoke-test namespace)
python -m app.server     # http://localhost:8000/health
```

### 2. Frontend (Next.js in `web/`)
```powershell
cd web
copy .env.example .env.local   # set MCP_URL and APP_PASSWORD
npm.cmd install
npm.cmd run dev                # http://localhost:3000
```

## Environment Variables
**Backend (`.env` / Railway):**
- `GOOGLE_API_KEY` — Google AI Studio API key (free tier).
- `SUPERMEMORY_API_KEY` — Supermemory v5 API key.
- `MCP_SECRET` — Random URL secret (at least 24 characters).
- `GEMINI_MODEL` — Primary model (default `gemini-3.1-flash-lite`).
- `GEMINI_FALLBACK_MODEL` — Backup model for `with_fallbacks` (default `gemini-2.5-flash`).

**Frontend (`web/.env.local` / Vercel):**
- `MCP_URL` — Full Railway MCP URL (`https://<domain>.up.railway.app/mcp/<MCP_SECRET>`).
- `APP_PASSWORD` — Studio sign-in password (validated server-side; never stored in browser storage).

## Deployment
- **Railway (Backend)**: Deploy from GitHub (`railway.json` runs `python -m app.server` with `/health`).
- **Vercel (Frontend)**: Import the same repo, set **Root Directory** to `web`, add `MCP_URL` and `APP_PASSWORD`, and deploy.
- **Claude (MCP)**: In Claude → Settings → Connectors, add `https://<domain>.up.railway.app/mcp/<MCP_SECRET>` with **No sign-in**.
