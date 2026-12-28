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


def test_concurrent_feedback(monkeypatch):
    import time
    from concurrent.futures import ThreadPoolExecutor
    from app import server

    sdk = FakeSDK()
    orig_get = sdk.get

    def slow_get(ns, id):
        res = orig_get(ns, id)
        time.sleep(0.05)   # widens the race window to verify the lock works
        return res

    sdk.get = slow_get
    m = Memory(sdk)
    m.save_client("a", {"name": "A", "feedback": []})
    monkeypatch.setattr(server, "memory", lambda: m)

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(server.review_post, "a", "draft", False, "fb1")
        f2 = pool.submit(server.review_post, "a", "draft", False, "fb2")
        f1.result()
        f2.result()

    assert sorted(server.get_client("a")["feedback"]) == ["fb1", "fb2"]


def test_related_fallback():
    class BrokenSearchSDK(FakeSDK):
        def search(self, ns, **_):
            raise RuntimeError("Supermemory search timeout")

    m = Memory(BrokenSearchSDK())
    assert m.related("a", "rainy day") == []


def test_check_fallback():
    class FlakyCheckLLM:
        def invoke(self, prompt):
            if prompt.startswith("Check"):
                raise RuntimeError("429 rate limit")
            return NS(text="draft")

    res = run(build_graph(FlakyCheckLLM(), saved()), "a", "hi")
    assert res["draft"] == "draft"
    assert res["rewrites"] == 0
    assert "skipped" in res["issues"]


def test_follow_up_extracted():
    llm = FakeLLM('{"passed": true, "issues": [], "follow_up_questions": ["What is the discount percentage and end date?"]}')
    res = run(build_graph(llm, saved()), "a", "Write a sale post")
    assert res["rewrites"] == 0
    assert res["issues"] == ""
    assert res["validation_status"] == "needs_info"
    assert "discount percentage" in res["follow_up"]


def test_deterministic_validation():
    from app.validation import validate_deterministic

    res = validate_deterministic(
        "Big sale! #chai 🎉🎉🎉 [Offer Details]",
        ["max 2 emojis", "never use hashtags", "no exclamation marks", "under 5 words"],
    )
    failed = {r["rule"]: r["passed"] for r in res}
    assert failed["No unresolved placeholders"] is False
    assert failed["max 2 emojis"] is False
    assert failed["never use hashtags"] is False
    assert failed["no exclamation marks"] is False
    assert failed["under 5 words"] is False


def test_client_registry_and_duplicate_protection(monkeypatch):
    from app import server
    m = Memory(FakeSDK())
    monkeypatch.setattr(server, "memory", lambda: m)

    server.add_client("acme", "Acme Co", "clear", "founders", ["no emojis"], category="B2B", overwrite=False)
    listed = server.list_clients()
    assert any(c["client_id"] == "acme" and c["name"] == "Acme Co" for c in listed)

    with pytest.raises(ValueError, match="already exists"):
        server.add_client("acme", "Acme Co 2", "clear", "founders", [], overwrite=False)


def test_approval_guards_and_facts(monkeypatch):
    from app import server
    m = saved()
    monkeypatch.setattr(server, "memory", lambda: m)
    monkeypatch.setattr(server, "llm", lambda: FakeLLM("PASS"))

    with pytest.raises(ValueError, match="placeholders"):
        server.review_post("a", "Come for [Offer Details]!", approved=True)

    # Backend enforces validation before approval
    with pytest.raises(ValueError, match="validated"):
        server.review_post("a", "Fresh chai daily.", approved=True)

    assert server.validate_draft_tool("a", "Fresh chai daily.", "hi")["validation_status"] == "passed"
    assert server.review_post("a", "Fresh chai daily.", approved=True, fact="Open 8 AM-10 PM") == "Saved."
    assert server.review_post("a", "Fresh chai daily.", approved=True) == "Already approved."
    client = server.get_client("a")
    assert len(client["drafts"]) == 1
    assert client["facts"][0]["text"] == "Open 8 AM-10 PM"


def test_validate_draft_recheck(monkeypatch):
    from app import server
    m = saved()
    m.save_client("a", {"name": "A", "tone": "calm", "audience": "all", "rules": ["no exclamation marks"]})
    monkeypatch.setattr(server, "memory", lambda: m)
    monkeypatch.setattr(server, "llm", lambda: FakeLLM("PASS"))

    bad = server.validate_draft_tool("a", "Hello world!", "hi")
    assert bad["validation_status"] == "failed"

    good = server.validate_draft_tool("a", "Hello world.", "hi")
    assert good["validation_status"] == "passed"


def test_deterministic_edge_cases():
    from app.validation import count_emojis, validate_deterministic

    # Flag pair (🇮🇳) and ZWJ family (👨‍👩‍👧) should each count as 1 emoji
    assert count_emojis("Ready for chai? 🇮🇳👨‍👩‍👧") == 2

    res = validate_deterministic(
        "Ready for chai? 🇮🇳👨‍👩‍👧",
        ["include a question at the end", "max 2 emojis", "under 4 words", "maximum 4 words"],
    )
    by_rule = {r["rule"]: r["passed"] for r in res}
    assert by_rule["include a question at the end"] is True
    assert by_rule["max 2 emojis"] is True
    assert by_rule["under 4 words"] is False      # 4 words is NOT strictly under 4
    assert by_rule["maximum 4 words"] is True     # 4 words IS <= max 4


def test_legacy_migration_and_registry_errors(monkeypatch):
    import json
    from app import server

    sdk = FakeSDK()
    # Seed a legacy client directly in client_legacy without touching studio_registry
    legacy_profile = {
        "name": "Legacy Cafe",
        "tone": "cozy",
        "audience": "locals",
        "rules": ["no emojis"],
        "feedback": ["keep it warm"],
    }
    sdk.docs[("client_legacy", "brand-rulebook")] = {"profile": json.dumps(legacy_profile)}
    m = Memory(sdk)
    monkeypatch.setattr(server, "memory", lambda: m)

    # 0 clients before migration
    assert json.loads(json.dumps(server.list_clients())) == []

    # Reading legacy client migrates it to registry without overwriting feedback
    prof = server.get_client("legacy")
    assert prof["feedback"] == ["keep it warm"]
    listed = server.list_clients()
    assert len(listed) == 1 and listed[0]["client_id"] == "legacy"

    # Supermemory error must propagate, not return []
    def broken_get(ns, id):
        raise RuntimeError("Supermemory outage")

    sdk.get = broken_get
    with pytest.raises(RuntimeError, match="Supermemory outage"):
        server.list_clients()


def test_end_to_end_two_brands_journey(monkeypatch):
    from app import server

    class SmartFakeLLM:
        def invoke(self, prompt):
            if prompt.startswith("Check"):
                if "[Offer" in prompt:
                    return NS(text='{"passed": true, "issues": [], "follow_up_questions": ["What is the offer?"]}')
                return NS(text='{"passed": true, "issues": [], "follow_up_questions": []}')
            if "20% off" in prompt:
                return NS(text="Enjoy 20% off filter chai today. Ready for a cup?")
            if "CAMPAIGN REQUEST: Write a Diwali sale post" in prompt:
                return NS(text="Celebrate Diwali with [Offer Details]. Ready for chai?")
            return NS(text="Fresh sourdough every morning.")

    m = Memory(FakeSDK())
    monkeypatch.setattr(server, "memory", lambda: m)
    monkeypatch.setattr(server, "llm", lambda: SmartFakeLLM())
    server.graph.cache_clear()

    # 1. Onboard two brands & verify discovery
    server.add_client("chai-corner", "Chai Corner", "warm", "students", ["include a question at the end"], overwrite=False)
    server.add_client("bloom-bakery", "Bloom Bakery", "bright", "families", ["never use hashtags"], overwrite=False)
    assert len(server.list_clients()) == 2

    # 2. Missing info -> needs_info blocks approval on backend
    needs = server.create_post("chai-corner", "Write a Diwali sale post", platform="instagram")
    assert needs["validation_status"] == "needs_info"
    with pytest.raises(ValueError):
        server.review_post("chai-corner", needs["draft"], approved=True)

    # 3. Provide temporary campaign detail -> passes validation
    ready = server.create_post("chai-corner", "Write a Diwali sale post", platform="instagram", campaign_details="20% off filter chai")
    assert ready["validation_status"] == "passed"

    # 4. Manual edit invalidates backend approval until validate_draft runs
    edited = ready["draft"].replace("today.", "this week.")
    with pytest.raises(ValueError, match="validated"):
        server.review_post("chai-corner", edited, approved=True)

    recheck = server.validate_draft_tool("chai-corner", edited, "Write a Diwali sale post")
    assert recheck["validation_status"] == "passed"

    # 5. Approve & verify isolation + history
    assert server.review_post("chai-corner", edited, approved=True, feedback="Always mention filter chai") == "Saved."
    chai = server.get_client("chai-corner")
    bloom = server.get_client("bloom-bakery")
    assert len(chai["drafts"]) == 1 and chai["drafts"][0]["approved"] is True
    assert chai["feedback"] == ["Always mention filter chai"]
    assert bloom["feedback"] == [] and bloom["drafts"] == []
