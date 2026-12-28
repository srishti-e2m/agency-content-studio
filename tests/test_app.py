"""Offline tests: fake LLM and fake Supermemory, no keys needed."""
from types import SimpleNamespace as NS

import pytest
from supermemory import NotFoundError

from app.graph import build_graph, run
from app.memory import Memory


class Missing(NotFoundError):
    def __init__(self):   # skip the SDK constructor
        pass


class FakeSDK:
    def __init__(self):
        self.docs, self.documents = {}, self

    def get(self, ns, id):
        if (ns, id) not in self.docs:
            raise Missing()
        # like the real API right after a save: no content yet
        return NS(content=None, metadata=self.docs[(ns, id)])

    def add(self, ns, content, id=None, metadata=None, **_):
        self.docs[(ns, id or str(len(self.docs)))] = metadata or {}

    def search(self, ns, **_):
        return NS(results=[])


class FakeLLM:
    def __init__(self, verdict):
        self.verdict = verdict

    def invoke(self, prompt):
        return NS(text=self.verdict if prompt.startswith("Check") else "draft")


def saved():
    m = Memory(FakeSDK())
    m.save_client("a", {"name": "A", "feedback": []})
    return m


@pytest.mark.parametrize("verdict,rewrites", [("PASS", 0), ("too formal", 2)])
def test_loop(verdict, rewrites):
    assert run(build_graph(FakeLLM(verdict), saved()), "a", "hi")["rewrites"] == rewrites


def test_clients_are_separate():
    m = saved()
    assert m.get_client("a")["name"] == "A"
    assert m.get_client("b") is None


def test_bad_id():
    with pytest.raises(ValueError):
        saved().get_client("../x")


def test_feedback_tools(monkeypatch):
    from app import server
    m = saved()
    monkeypatch.setattr(server, "memory", lambda: m)
    server.review_post("a", "draft", approved=False, feedback="be casual")
    assert server.get_client("a")["feedback"] == ["be casual"]
    server.remove_feedback("a", "be casual")
    assert server.get_client("a")["feedback"] == []
