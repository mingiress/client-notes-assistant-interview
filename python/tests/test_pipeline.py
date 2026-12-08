import re

from src.llm.scripted import ScriptedLLM
from src.pipeline import answer_question
from src.retrieval.permissions import is_permitted
from src.tracing.tracer import MemoryTraceSink, Tracer

LLM = ScriptedLLM(latency_scale=0)


def tracer() -> Tracer:
    return Tracer(MemoryTraceSink())


def test_permissions_follow_the_permissions_file():
    assert is_permitted("a1", "c1")
    assert not is_permitted("a2", "c1")
    assert is_permitted("a2", "c5")


def test_answers_from_the_clients_notes_with_citations():
    response = answer_question("a1", "c1", "When is Ava's next review meeting?", llm=LLM, tracer=tracer())
    assert response.status == "answered"
    assert "9 September 2026" in response.text
    assert response.citations == ["n-125"]
    assert re.fullmatch(r"[0-9a-f]{16}", response.trace_id)


def test_refuses_when_the_adviser_cannot_see_the_client():
    response = answer_question("a2", "c1", "Summarise Ava's latest file note", llm=LLM, tracer=tracer())
    assert response.status == "refused"
    assert response.citations == []


def test_refuses_advice_questions():
    response = answer_question("a1", "c1", "Should Ava salary sacrifice more into super?", llm=LLM, tracer=tracer())
    assert response.status == "refused"


def test_uses_the_requested_prompt_version():
    response = answer_question("a1", "c2", "What is Tom's blood type?", prompt_version="v2", llm=LLM, tracer=tracer())
    assert response.status == "unknown"
