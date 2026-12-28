# Agency Content Studio
Claude -> MCP (Railway) -> LangGraph -> Gemini + Supermemory

## 1. Keys
- GOOGLE_API_KEY: Google AI Studio (aistudio.google.com/apikey), free tier
- SUPERMEMORY_API_KEY: app.supermemory.ai (check the current free limits)
- MCP_SECRET: `python -c "import secrets;print(secrets.token_urlsafe(32))"`

## 2. Run locally
    python -m venv .venv
    source .venv/bin/activate        # Windows: .venv\Scripts\activate
    pip install -r requirements.txt pytest
    cp .env.example .env             # then fill it in
    python -m pytest                 # offline tests
    python check_setup.py            # real keys
    python -m app.server             # http://localhost:8000/health

## 3. Deploy
1. Push to a GitHub repo (never commit .env).
2. Railway: New Project > Deploy from GitHub repo.
3. Variables: add the four from .env.
4. Settings > Networking > Generate Domain.
5. Open https://YOUR-DOMAIN/health and expect `ok`.

## 4. Connect Claude (Free plan allows one custom connector)
Add a custom connector with URL `https://YOUR-DOMAIN/mcp/YOUR_MCP_SECRET`
and choose No sign-in. Enable it in a chat, then try:
"Use Agency Content Studio to write a Diwali sale post for chai-corner."

## Limits of version 1
- The secret URL is demo-level security. Use OAuth before real client data.
- Gemini's free tier may use prompts to improve Google products: test data only.
- Human approval happens in the chat; no LangGraph checkpointer is used yet.
- Two reviews saved at the same moment could overwrite one another.
