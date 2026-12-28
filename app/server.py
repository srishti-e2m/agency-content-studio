"""The MCP server Claude and the web studio talk to."""
import hashlib
import os
from datetime import datetime, timezone
from functools import lru_cache
from threading import Lock

import uvicorn
from dotenv import load_dotenv
from fastmcp import FastMCP
from langchain_google_genai import ChatGoogleGenerativeAI
from starlette.responses import PlainTextResponse

from app.graph import build_graph, run, validate_draft as run_validation
from app.memory import Memory
from app.validation import find_placeholders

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
def llm():
    primary_name = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")
    fallback_name = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-2.5-flash")
    primary = ChatGoogleGenerativeAI(model=primary_name, timeout=30, max_retries=1)
    if fallback_name and fallback_name != primary_name:
        backup = ChatGoogleGenerativeAI(model=fallback_name, timeout=30, max_retries=1)
        return primary.with_fallbacks([backup])
    return primary


@lru_cache
def graph():
    return build_graph(llm(), memory())


def _draft_hash(draft: str) -> str:
    return hashlib.sha256((draft or "").strip().encode("utf-8")).hexdigest()[:12]


def _record_validation(client_id: str, draft: str, status: str, follow_up: str) -> None:
    h = _draft_hash(draft)
    with _client_lock(client_id):
        client = memory().get_client(client_id)
        if client is None:
            return
        vals = dict(client.get("validations") or {})
        vals.pop(h, None)
        vals[h] = {"status": status, "follow_up": bool((follow_up or "").strip())}
        # Keep the 20 most recent validation entries
        if len(vals) > 20:
            for old_k in list(vals.keys())[:-20]:
                vals.pop(old_k, None)
        client["validations"] = vals
        memory().save_client(client_id, client)


@mcp.tool
def list_clients() -> list[dict]:
    """List all saved clients in the agency registry."""
    return memory().list_clients()


@mcp.tool
def add_client(client_id: str, name: str, tone: str, audience: str,
               rules: list[str], category: str = "",
               overwrite: bool = True) -> str:
    """Create or update a client's brand profile. client_id example: chai-corner"""
    with _client_lock(client_id):
        old = memory().get_client(client_id)
        if old is not None and not overwrite:
            raise ValueError(f"Client '{client_id}' already exists.")
        old = old or {}
        memory().save_client(client_id, {
            "name": name,
            "category": category or old.get("category", ""),
            "tone": tone,
            "audience": audience,
            "rules": rules,
            "facts": old.get("facts", []),
            "feedback": old.get("feedback", []),
            "drafts": old.get("drafts", []),
            "validations": old.get("validations", {}),
        })
    return f"Saved {name}."


@mcp.tool
def create_post(client_id: str, request: str, platform: str = "general",
                content_type: str = "social post", objective: str = "engagement",
                campaign_details: str = "") -> dict:
    """Draft a social media post for a saved client. Show the draft to the user.
    If follow_up is non-empty, ask the user those questions before approving."""
    result = run(
        graph(),
        client_id,
        request,
        platform=platform,
        content_type=content_type,
        objective=objective,
        campaign_details=campaign_details,
    )
    val_status = result.get("validation_status", "passed")
    follow_up = result.get("follow_up", "")
    _record_validation(client_id, result["draft"], val_status, follow_up)
    return {
        "draft": result["draft"],
        "unresolved_issues": result["issues"],
        "follow_up": follow_up,
        "validation_status": val_status,
        "rule_results": result.get("rule_results", []),
        "memory_status": result.get("memory_status", "ok"),
        "rewrites": result["rewrites"],
    }


@mcp.tool(name="validate_draft")
def validate_draft_tool(client_id: str, draft: str, request: str = "",
                        platform: str = "general",
                        campaign_details: str = "") -> dict:
    """Re-validate a manually edited draft against deterministic rules and brand tone."""
    client = memory().get_client(client_id)
    if client is None:
        raise ValueError("Unknown client. Call add_client first.")
    res = run_validation(llm(), client, draft, request, platform=platform,
                         campaign_details=campaign_details)
    _record_validation(client_id, draft, res["validation_status"], res.get("follow_up", ""))
    return res


@mcp.tool
def review_post(client_id: str, draft: str, approved: bool,
                feedback: str = "", fact: str = "",
                fact_source: str = "client brief",
                platform: str = "general") -> str:
    """Record the user's verdict. Call only after the user has reviewed a draft.
    feedback is remembered as a long-term editorial preference; fact is a verified business fact."""
    if approved and find_placeholders(draft):
        raise ValueError("Cannot approve a draft that still has [bracketed] placeholders.")

    draft_hash = _draft_hash(draft)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    with _client_lock(client_id):
        client = memory().get_client(client_id)
        if client is None:
            raise ValueError("Unknown client. Call add_client first.")

        if approved:
            val = (client.get("validations") or {}).get(draft_hash)
            if not val:
                raise ValueError("Draft must be validated before approval. Call validate_draft first.")
            if val.get("has_follow_up") or val.get("follow_up"):
                raise ValueError("Cannot approve a draft with outstanding clarification questions.")
            if val.get("status") != "passed":
                raise ValueError(f"Cannot approve a draft with validation status '{val.get('status')}'.")

        changed = False
        if approved and any(d.get("id") == draft_hash and d.get("approved") for d in client.get("drafts", [])):
            return "Already approved."

        if feedback:
            client["feedback"].append(feedback)
            changed = True
        if fact:
            client["facts"].append({"text": fact, "source": fact_source, "added_at": now})
            changed = True
        if approved or feedback:
            drafts = list(client.get("drafts") or [])
            drafts.insert(0, {
                "id": draft_hash,
                "draft": draft,
                "platform": platform,
                "approved": approved,
                "feedback": feedback,
                "at": now,
            })
            client["drafts"] = drafts[:15]
            changed = True
        if changed:
            memory().save_client(client_id, client)

    if approved:
        memory().save_approved(client_id, draft)
    return "Saved." if (feedback or fact or approved) else "Nothing to save."


@mcp.tool
def get_client(client_id: str) -> dict:
    """Show a client's saved brand profile, facts, feedback, and recent drafts."""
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
