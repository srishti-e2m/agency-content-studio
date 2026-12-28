"""The MCP server Claude talks to."""
import os
from functools import lru_cache
from threading import Lock

import uvicorn
from dotenv import load_dotenv
from fastmcp import FastMCP
from langchain_google_genai import ChatGoogleGenerativeAI
from starlette.responses import PlainTextResponse

from app.graph import build_graph, run
from app.memory import Memory

load_dotenv()
mcp = FastMCP("Agency Content Studio")
_locks: dict[str, Lock] = {}
_locks_guard = Lock()


def _client_lock(client_id: str) -> Lock:
    """Return a per-client lock so concurrent edits don't overwrite each other."""
    with _locks_guard:
        return _locks.setdefault(client_id, Lock())


@lru_cache
def memory() -> Memory:
    return Memory()


@lru_cache
def graph():
    primary_name = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")
    fallback_name = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-2.5-flash")
    llm = ChatGoogleGenerativeAI(model=primary_name, timeout=30, max_retries=1)
    if fallback_name and fallback_name != primary_name:
        backup = ChatGoogleGenerativeAI(model=fallback_name, timeout=30, max_retries=1)
        llm = llm.with_fallbacks([backup])
    return build_graph(llm, memory())


@mcp.tool
def add_client(client_id: str, name: str, tone: str, audience: str,
               rules: list[str]) -> str:
    """Create or update a client's brand profile. client_id example: chai-corner"""
    with _client_lock(client_id):
        old = memory().get_client(client_id) or {}
        memory().save_client(client_id, {
            "name": name, "tone": tone, "audience": audience, "rules": rules,
            "feedback": old.get("feedback", [])})
    return f"Saved {name}."


@mcp.tool
def create_post(client_id: str, request: str) -> dict:
    """Draft a social media post for a saved client. Show the draft to the user.
    If follow_up is non-empty, ask the user those questions and save their answer via review_post."""
    result = run(graph(), client_id, request)
    return {
        "draft": result["draft"],
        "unresolved_issues": result["issues"],
        "follow_up": result.get("follow_up", ""),
        "rewrites": result["rewrites"],
    }


@mcp.tool
def review_post(client_id: str, draft: str, approved: bool,
                feedback: str = "") -> str:
    """Record the user's verdict. Call only after the user has reviewed a draft.
    feedback is remembered for all future posts of this client."""
    with _client_lock(client_id):
        client = memory().get_client(client_id)
        if client is None:
            raise ValueError("Unknown client. Call add_client first.")
        if feedback:
            client["feedback"].append(feedback)
            memory().save_client(client_id, client)
    if approved:
        memory().save_approved(client_id, draft)
    return "Saved." if feedback or approved else "Nothing to save."


@mcp.tool
def get_client(client_id: str) -> dict:
    """Show a client's saved brand profile and all remembered feedback."""
    client = memory().get_client(client_id)
    if client is None:
        raise ValueError("Unknown client. Call add_client first.")
    return client


@mcp.tool
def remove_feedback(client_id: str, feedback: str) -> str:
    """Delete one remembered feedback line. Only when the user asks.
    Pass the exact text as shown by get_client."""
    with _client_lock(client_id):
        client = get_client(client_id)
        if feedback not in client["feedback"]:
            raise ValueError("No such feedback. Call get_client for the exact text.")
        client["feedback"].remove(feedback)
        memory().save_client(client_id, client)
    return "Removed."


@mcp.custom_route("/health", methods=["GET"])
async def health(_request):
    return PlainTextResponse("ok")


def main():
    secret = os.getenv("MCP_SECRET", "")
    if len(secret) < 24:
        raise SystemExit("Set MCP_SECRET to at least 24 random characters.")
    app = mcp.http_app(path=f"/mcp/{secret}", stateless_http=True)
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")),
                access_log=False)   # keeps the secret out of request logs


if __name__ == "__main__":
    main()
