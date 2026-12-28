"""Supermemory v5. One namespace per client, so clients never mix."""
import json
import re

from supermemory import NotFoundError, Supermemory

RULEBOOK = "brand-rulebook"   # exact rules, read back by id


def _ns(client_id: str) -> str:
    if not re.fullmatch(r"[a-z0-9_-]{1,50}", client_id):
        raise ValueError("client_id: use lowercase letters, numbers, - or _")
    return f"client_{client_id}"


class Memory:
    def __init__(self, sdk=None):
        self.sdk = sdk or Supermemory(timeout=20, max_retries=1)   # reads SUPERMEMORY_API_KEY

    def get_client(self, client_id: str) -> dict | None:
        try:
            doc = self.sdk.documents.get(_ns(client_id), RULEBOOK)
        except NotFoundError:
            return None
        # content is null until processing finishes, metadata is there at once
        saved = doc.metadata.get("profile")
        return json.loads(saved) if saved else None

    def save_client(self, client_id: str, profile: dict) -> None:
        data = json.dumps(profile)
        self.sdk.add(_ns(client_id), id=RULEBOOK, content=data,
                     metadata={"profile": data}, task_type="superrag")

    def save_approved(self, client_id: str, post: str) -> None:
        self.sdk.add(_ns(client_id), content=f"Approved post:\n{post}")

    def related(self, client_id: str, query: str) -> list[str]:
        try:
            found = self.sdk.search(_ns(client_id), query=query, limit=3,
                                    search_mode="hybrid")
            return [r.memory or r.chunk for r in found.results if r.memory or r.chunk]
        except Exception as exc:
            print(f"memory.related fallback (returning []): {exc}", flush=True)
            return []
