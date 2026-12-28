# Agency Content Studio: architecture

## Problem
Agencies juggle many clients, and tone and past feedback get forgotten.

## Flow
    Claude -> MCP (Streamable HTTP) -> server.py on Railway
      create_post: recall -> write -> check -> (rewrite, max 2) -> draft
      recall reads Supermemory; write and check call Gemini

## Choices and trade-offs
| Choice | Why | Cost |
|---|---|---|
| LangGraph | Visible steps and a rewrite loop | More code than one prompt |
| Supermemory, one namespace per client | Clients stay separate | External service |
| Exact profile kept in document metadata | Readable right after saving | Simultaneous saves can overwrite |
| Gemini free tier | No cost | Rate limits; test data only |
| Human approval in chat | Simple | Not enforced by the server |
| Secret URL | Simple for a demo | Not real authentication |

## Before real client data
OAuth login, a paid or privacy-reviewed model, enforced approval
(LangGraph checkpointer), backups and quality evaluation.

## Known gaps
Removing feedback does not delete approved posts already saved.
No auto-publishing, images or dashboards.
