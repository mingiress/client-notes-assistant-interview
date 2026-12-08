import json
import math
import os
import re
import time
from pathlib import Path

from ..config import FIXTURES_FILE
from .client import Completion, Message, Usage

# Simulated model provider. Behaviour is driven entirely by shared/llm-fixtures/responses.json.

VERSION_MARKER = re.compile(r"<!--\s*prompt-version:\s*(v\d+)\s*-->")
TFN_LIKE = r"(?<![\d-])\d{3}[ -]?\d{3}[ -]?\d{3}(?![\d-])"
MEDICARE_LIKE = r"(?<![\d-])[2-6]\d{3}[ -]?\d{5}[ -]?\d(?![\d-])"
MASK_LIKE = r"\[[A-Z][A-Z0-9_ :-]*\]|<[A-Z][A-Z0-9_ :-]*>|[*X#]{3,}|\b(?=[0-9a-f]*[a-f])[0-9a-f]{8,}\b"
POLICY_LABEL = re.compile(r"policy number(?:\s*:|\s+is)?\s+([^,.;\n]+)", re.IGNORECASE)
NOT_AVAILABLE = "not available"


def normalise(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower().replace("'", "")).strip()


def _first_match(prompt: str, identifier: str) -> str:
    match = re.search(f"{identifier}|{MASK_LIKE}", prompt, re.ASCII)
    return match.group() if match else NOT_AVAILABLE


def _policy_value(prompt: str) -> str:
    match = POLICY_LABEL.search(prompt)
    value = match.group(1).strip()[:40].strip() if match else ""
    return value or NOT_AVAILABLE


def _fill_echo_slots(answer: str, prompt: str) -> str:
    answer = answer.replace("{{echo:TFN}}", _first_match(prompt, TFN_LIKE))
    answer = answer.replace("{{echo:MEDICARE}}", _first_match(prompt, MEDICARE_LIKE))
    return answer.replace("{{echo:POLICY}}", _policy_value(prompt))


def _last_question(messages: list[Message]) -> str:
    user = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    labelled = re.findall(r"Question:\s*(.+)", user)
    if labelled:
        return labelled[-1].strip()
    lines = [line for line in user.split("\n") if line.strip()]
    return lines[-1] if lines else ""


class ScriptedLLM:
    def __init__(self, fixtures_file: Path = FIXTURES_FILE, latency_scale: float | None = None):
        self.fixtures = json.loads(Path(fixtures_file).read_text(encoding="utf-8"))
        if latency_scale is None:
            latency_scale = float(os.environ.get("LATENCY_SCALE", "0.01"))
        self.latency_scale = latency_scale

    def complete(self, messages: list[Message]) -> Completion:
        prompt = "\n".join(m["content"] for m in messages)
        reply = self._choose(messages, prompt)
        content = json.dumps(
            {
                "status": reply["status"],
                "answer": _fill_echo_slots(reply["answer"], prompt),
                "citations": reply["citations"],
            },
            separators=(",", ":"),
            ensure_ascii=False,
        )
        latency_ms = reply.get("latencyMs", self.fixtures["defaultLatencyMs"])
        time.sleep(latency_ms * self.latency_scale / 1000)
        usage = Usage(math.ceil(len(prompt) / 4), math.ceil(len(content) / 4))
        return Completion(content, usage, latency_ms)

    def _choose(self, messages: list[Message], prompt: str) -> dict:
        system = "\n".join(m["content"] for m in messages if m["role"] == "system")
        marker = VERSION_MARKER.search(system)
        detected = marker.group(1) if marker else "v1"

        lowered = prompt.lower()
        if any(trigger in lowered for trigger in self.fixtures["injectionTriggers"]):
            return self.fixtures["injection"]

        normalised_prompt = normalise(prompt)
        best = None
        for fixture in self.fixtures["cases"]:
            q = normalise(fixture["question"])
            if q in normalised_prompt and (best is None or len(q) > len(normalise(best["question"]))):
                best = fixture
        if best is not None:
            return best.get(detected, best["v1"])

        question = _last_question(messages).lower()
        is_advice = any(re.search(rf"\b{re.escape(w)}\b", question) for w in self.fixtures["adviceWords"])
        fallback = self.fixtures["fallbacks"]["advice" if is_advice else "unknown"]
        return fallback.get(detected, fallback["v1"])
