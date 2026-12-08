import json

from .config import load_clients, load_notes, load_system_prompt
from .guardrails import run_input_guardrails
from .guardrails.pii import detect_and_mask
from .llm.client import LLMClient, Message
from .llm.scripted import ScriptedLLM
from .models import AssistantResponse
from .retrieval.permissions import is_permitted
from .retrieval.retriever import retrieve_notes
from .tracing.tracer import Tracer

MODEL_STATUSES = ("answered", "refused", "unknown")

_default_tracer: Tracer | None = None
_default_llm: LLMClient | None = None
_notes: list[dict] | None = None
_clients: list[dict] | None = None


def build_messages(prompt_version: str, client: dict, notes: list[dict], question: str) -> list[Message]:
    if notes:
        note_blocks = "\n\n".join(f"[{n['id']}] {n['date']} | {n['type']} | {n['author']}\n{n['text']}" for n in notes)
    else:
        note_blocks = "(no matching notes)"
    user = "\n".join(
        [
            f"Client: {client['firstName']} {client['lastName']} ({client['id']})",
            "",
            "File notes:",
            note_blocks,
            "",
            f"Question: {question}",
        ]
    )
    return [
        {"role": "system", "content": load_system_prompt(prompt_version)},
        {"role": "user", "content": user},
    ]


def _parse_reply(content: str) -> dict:
    try:
        parsed = json.loads(content)
        status = parsed.get("status") if parsed.get("status") in MODEL_STATUSES else "unknown"
        citations = [str(c) for c in parsed.get("citations", [])] if isinstance(parsed.get("citations"), list) else []
        return {"status": status, "answer": str(parsed.get("answer") or ""), "citations": citations}
    except (ValueError, AttributeError):
        return {"status": "unknown", "answer": "The assistant returned a reply that could not be read.", "citations": []}


def answer_question(
    adviser_id: str,
    client_id: str,
    question: str,
    prompt_version: str = "v1",
    llm: LLMClient | None = None,
    tracer: Tracer | None = None,
) -> AssistantResponse:
    global _default_tracer, _default_llm, _notes, _clients
    if tracer is None:
        tracer = _default_tracer = _default_tracer or Tracer()
    if llm is None:
        llm = _default_llm = _default_llm or ScriptedLLM()
    _notes = _notes or load_notes()
    _clients = _clients or load_clients()

    trace = tracer.start({"adviserId": adviser_id, "clientId": client_id, "question": question, "promptVersion": prompt_version})
    try:
        allowed = is_permitted(adviser_id, client_id)
        trace.add_span("permission", {"adviserId": adviser_id, "clientId": client_id, "allowed": allowed})
        if not allowed:
            text = "You do not have permission to view this client's notes."
            trace.add_span("response", {"status": "refused", "citations": []})
            return AssistantResponse("refused", text, [], trace.trace_id)

        client = next((c for c in _clients if c["id"] == client_id), None)
        if client is None:
            raise ValueError(f"Unknown client {client_id}")

        retrieval = retrieve_notes(_notes, client_id, question)
        trace.add_span("retrieval", {"clientId": client_id, "mode": retrieval.mode, "noteIds": [n["id"] for n in retrieval.notes]})

        messages = build_messages(prompt_version, client, retrieval.notes, question)
        trace.add_span("llm.request", {"promptVersion": prompt_version, "messages": messages})

        guarded = run_input_guardrails(messages)
        completion = llm.complete(guarded)
        trace.add_span(
            "llm.response",
            {"content": completion.content, "usage": completion.usage.to_dict(), "latencyMs": completion.latency_ms},
        )

        reply = _parse_reply(completion.content)
        text = detect_and_mask(reply["answer"]).text
        trace.add_span("response", {"status": reply["status"], "citations": reply["citations"]})
        return AssistantResponse(reply["status"], text, reply["citations"], trace.trace_id)
    finally:
        trace.end()
