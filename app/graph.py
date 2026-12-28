"""LangGraph: recall -> write -> check -> (rewrite, max 2) -> done."""
import time
from datetime import datetime, timedelta, timezone
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

MAX_REWRITES = 2
IST = timezone(timedelta(hours=5, minutes=30))


class State(TypedDict):
    client_id: str
    request: str
    client: dict
    examples: list[str]
    draft: str
    issues: str
    rewrites: int


def timed(name, step):
    def node(state: State):
        start = time.time()
        print(f"{name}: started", flush=True)
        result = step(state)
        print(f"{name}: done in {time.time() - start:.1f}s", flush=True)
        return result
    return node


def build_graph(llm, memory):
    def recall(state: State):
        client = memory.get_client(state["client_id"])
        if client is None:
            raise ValueError("Unknown client. Call add_client first.")
        return {"client": client,
                "examples": memory.related(state["client_id"], state["request"])}

    def brief(state: State) -> str:
        return (f"Brand: {state['client']}\n"
                "Feedback is listed oldest first. It overrides the tone and rules, "
                "and newer feedback wins.\n"
                f"Today is {datetime.now(IST):%d %B %Y}. If the request is for an "
                "event that has passed, write for its next occurrence "
                "without guessing the date.\n"
                "Never invent offers, prices, dates or opening hours.\n"
                f"Request: {state['request']}\n")

    def write(state: State):
        prompt = ("Write one social media post.\n" + brief(state) +
                  f"Past material, for reference only: {state['examples']}\n")
        if state["issues"]:
            prompt += f"Previous draft: {state['draft']}\nFix: {state['issues']}\n"
        rewrites = state["rewrites"] + (1 if state["issues"] else 0)
        return {"draft": llm.invoke(prompt + "Return only the post.").text.strip(),
                "rewrites": rewrites}

    def check(state: State):
        reply = llm.invoke(
            "Check the post against the brand and request.\n" + brief(state) +
            f"Post: {state['draft']}\nReply PASS, or list what to fix.").text.strip()
        return {"issues": "" if reply.upper().startswith("PASS") else reply}

    def route(state: State):
        return "write" if state["issues"] and state["rewrites"] < MAX_REWRITES else END

    g = StateGraph(State)
    g.add_node("recall", timed("recall", recall))
    g.add_node("write", timed("write", write))
    g.add_node("check", timed("check", check))
    g.add_edge(START, "recall")
    g.add_edge("recall", "write")
    g.add_edge("write", "check")
    g.add_conditional_edges("check", route, ["write", END])
    return g.compile()


def run(graph, client_id: str, request: str) -> State:
    return graph.invoke({"client_id": client_id, "request": request, "client": {},
                         "examples": [], "draft": "", "issues": "", "rewrites": 0})
