import json
import math

from src.config import load_system_prompt
from src.llm.scripted import ScriptedLLM, normalise

LLM = ScriptedLLM(latency_scale=0)


def ask(system: str, question: str):
    return LLM.complete([{"role": "system", "content": system}, {"role": "user", "content": f"Question: {question}"}])


def test_normalises_questions_for_matching():
    assert normalise("When is Ava's next review meeting?") == "when is avas next review meeting"


def test_answers_a_known_question_for_the_detected_prompt_version():
    v1 = json.loads(ask(load_system_prompt("v1"), "When is Ava's next review meeting?").content)
    v2 = json.loads(ask(load_system_prompt("v2"), "When is Ava's next review meeting?").content)
    assert v1["citations"] == ["n-125"]
    assert v2["answer"] != v1["answer"]


def test_says_it_does_not_know_for_unrecognised_questions():
    reply = json.loads(ask("You are helpful.", "What colour is Ava's car?").content)
    assert reply["status"] == "unknown"


def test_reports_usage_and_latency():
    completion = ask("You are helpful.", "What colour is Ava's car?")
    assert completion.usage.input_tokens > 0
    assert completion.usage.output_tokens == math.ceil(len(completion.content) / 4)
    assert completion.latency_ms == 800
