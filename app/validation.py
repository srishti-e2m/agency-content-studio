"""Deterministic backend validation for measurable brand rules and placeholders."""
import re

PLACEHOLDER_RE = re.compile(r"\[[^\]\n]{2,60}\]")
HASHTAG_RE = re.compile(r"(?:^|\s)#\w+")
# Matches flag pairs and ZWJ/modifier/variation-selector emoji sequences as single grapheme units
EMOJI_SEQ_RE = re.compile(
    r"(?:[\U0001F1E6-\U0001F1FF]{2}"
    r"|[\U0001F300-\U0001FAFF\u2600-\u27BF](?:\uFE0F|\U0001F3FB-\U0001F3FF)?"
    r"(?:\u200D[\U0001F300-\U0001FAFF\u2600-\u27BF](?:\uFE0F|\U0001F3FB-\U0001F3FF)?)*)"
)
TRAILING_EMOJI_WS_RE = re.compile(
    r"(?:[\s\uFE0F\u200D\U0001F1E6-\U0001F1FF\U0001F3FB-\U0001F3FF\U0001F300-\U0001FAFF\u2600-\u27BF])+$"
)


def count_words(text: str) -> int:
    return len(text.split()) if text and text.strip() else 0


def count_emojis(text: str) -> int:
    return len(EMOJI_SEQ_RE.findall(text or ""))


def find_placeholders(text: str) -> list[str]:
    return PLACEHOLDER_RE.findall(text or "")


def validate_deterministic(draft: str, rules: list[str] | None = None) -> list[dict]:
    """Check measurable rules and unresolved placeholders deterministically."""
    results: list[dict] = []
    text = (draft or "").strip()
    placeholders = find_placeholders(text)
    if placeholders:
        results.append({
            "rule": "No unresolved placeholders",
            "passed": False,
            "kind": "deterministic",
            "reason": f"Missing details: {', '.join(placeholders[:3])}",
        })

    for raw_rule in rules or []:
        rule = raw_rule.strip()
        low = rule.lower()
        passed: bool | None = None
        reason = ""

        max_emoji = re.search(r"(?:max(?:imum)?|at most)\s+(\d+)\s+emoji", low)
        if max_emoji:
            limit = int(max_emoji.group(1))
            actual = count_emojis(text)
            passed = actual <= limit
            reason = f"{actual} of max {limit} emojis"
        elif "no emoji" in low or "never use emoji" in low:
            actual = count_emojis(text)
            passed = actual == 0
            reason = f"{actual} emojis found"
        elif "no hashtag" in low or "never use hashtag" in low:
            found = HASHTAG_RE.findall(text)
            passed = len(found) == 0
            reason = "Hashtag found" if not passed else "No hashtags"
        elif "no exclamation" in low:
            passed = "!" not in text
            reason = "Contains '!'" if not passed else "No '!'"
        elif "question at the end" in low or "end with a question" in low:
            tail = TRAILING_EMOJI_WS_RE.sub("", text)
            passed = tail.endswith("?")
            reason = "Ends with '?'" if passed else "Does not end with '?'"
        elif re.search(r"\bunder\s+(\d+)\s+words", low):
            limit = int(re.search(r"\bunder\s+(\d+)\s+words", low).group(1))
            actual = count_words(text)
            passed = actual < limit
            reason = f"{actual} words (must be under {limit})"
        elif re.search(r"(?:max(?:imum)?|at most)\s+(\d+)\s+words", low):
            limit = int(re.search(r"(?:max(?:imum)?|at most)\s+(\d+)\s+words", low).group(1))
            actual = count_words(text)
            passed = actual <= limit
            reason = f"{actual} of max {limit} words"
        else:
            forbid = re.search(r"(?:never use|avoid|forbid|no)\s+[\"']([^\"']+)[\"']", low)
            if forbid:
                word = forbid.group(1).strip()
                passed = word not in text.lower()
                reason = f"Contains forbidden '{word}'" if not passed else f"No '{word}'"

        if passed is not None:
            results.append({
                "rule": rule,
                "passed": passed,
                "kind": "deterministic",
                "reason": reason,
            })

    return results
