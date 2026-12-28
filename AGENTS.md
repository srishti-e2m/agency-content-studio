# Project context for the coding agent
Owner: a learner (AI adoption specialist trainee, MSc Data Science).
Goal: understand LangGraph, Supermemory, MCP and Railway by building this.
Explain each change simply and casually, and why, before making it.

Use case: a content studio for a digital agency that remembers each client's
tone and feedback. Flow: recall -> write -> check -> rewrite (max 2).
MCP tools: add_client, create_post, review_post, get_client, remove_feedback.

Rules:
- Supermemory v5 only (namespaces). Never v3/v4 or containerTag.
- Free tiers only: Gemini API, Claude Free (one custom connector).
- Never commit .env or print secrets. Test data only.
- Run `python -m pytest` after every change.
Out of scope for v1: auto-publishing, images, dashboards, OAuth.
Status: code written and tested offline; not yet run with real keys or deployed.
