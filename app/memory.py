"""Supermemory v5. One namespace per client, plus a central studio registry."""
import json
import re
from datetime import datetime, timezone

from supermemory import NotFoundError, Supermemory

RULEBOOK = "brand-rulebook"       # exact rules & metadata, read back by id
REGISTRY_NS = "studio_registry"   # authoritative index of all client IDs
REGISTRY_DOC = "clients-index"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _ns(client_id: str) -> str:
    if not re.fullmatch(r"[a-z0-9_-]{1,50}", client_id):
        raise ValueError("client_id: use lowercase letters, numbers, - or _")
    return f"client_{client_id}"


def _normalize_profile(profile: dict) -> dict:
    """Ensure every brand profile has all structured sections."""
    return {
        "name": profile.get("name", ""),
        "category": profile.get("category", ""),
        "tone": profile.get("tone", ""),
        "audience": profile.get("audience", ""),
        "rules": list(profile.get("rules") or []),
        "facts": list(profile.get("facts") or []),
        "feedback": list(profile.get("feedback") or []),
        "drafts": list(profile.get("drafts") or []),
        "validations": dict(profile.get("validations") or {}),
        "updated_at": profile.get("updated_at", ""),
    }


class Memory:
    def __init__(self, sdk=None):
        self.sdk = sdk or Supermemory(timeout=20, max_retries=1)
        self.last_search_status = "ok"

    def _get_registry(self) -> list[dict]:
        try:
            doc = self.sdk.documents.get(REGISTRY_NS, REGISTRY_DOC)
        except NotFoundError:
            return []
        raw = (doc.metadata or {}).get("clients")
        return json.loads(raw) if raw else []

    def _save_registry(self, clients: list[dict]) -> None:
        data = json.dumps(clients)
        self.sdk.add(REGISTRY_NS, id=REGISTRY_DOC, content=data,
                     metadata={"clients": data}, task_type="superrag")

    def list_clients(self) -> list[dict]:
        """Return all registered clients from the central Supermemory registry."""
        return self._get_registry()

    def register_client(self, client_id: str, name: str, category: str = "") -> None:
        clients = self._get_registry()
        entry = {
            "client_id": client_id,
            "name": name,
            "category": category,
            "updated_at": _now_iso(),
        }
        updated = [c for c in clients if c.get("client_id") != client_id]
        updated.insert(0, entry)
        self._save_registry(updated)

    def get_client(self, client_id: str) -> dict | None:
        try:
            doc = self.sdk.documents.get(_ns(client_id), RULEBOOK)
        except NotFoundError:
            return None
        saved = (doc.metadata or {}).get("profile")
        if not saved:
            return None
        prof = _normalize_profile(json.loads(saved))
        # Backward-compatible registry migration: register legacy clients without overwriting profile data
        registry = self._get_registry()
        if not any(c.get("client_id") == client_id for c in registry):
            self.register_client(client_id, prof.get("name", client_id), prof.get("category", ""))
        return prof

    def save_client(self, client_id: str, profile: dict) -> None:
        clean = _normalize_profile(profile)
        clean["updated_at"] = _now_iso()
        data = json.dumps(clean)
        self.sdk.add(_ns(client_id), id=RULEBOOK, content=data,
                     metadata={"profile": data}, task_type="superrag")
        self.register_client(client_id, clean.get("name", client_id), clean.get("category", ""))

    def save_approved(self, client_id: str, post: str) -> None:
        self.sdk.add(_ns(client_id), content=f"Approved post:\n{post}")

    def related(self, client_id: str, query: str) -> list[str]:
        """Return up to 3 related past posts and track search health in last_search_status."""
        try:
            found = self.sdk.search(_ns(client_id), query=query, limit=3,
                                    search_mode="hybrid")
            self.last_search_status = "ok"
            return [r.memory or r.chunk for r in found.results if r.memory or r.chunk]
        except Exception as exc:
            print(f"memory.related fallback (returning []): {exc}", flush=True)
            self.last_search_status = "degraded"
            return []
