import re
from dataclasses import dataclass
from typing import Literal

STOPWORDS = set(
    (
        "the and for are was were has have had what when who whom which where why how can could would "
        "should will you your our his her him she they them their its with from into about this that "
        "these those any tell give show please does did there been being also than then"
    ).split(" ")
)

SUMMARY_PATTERN = re.compile(r"summar|recent|latest", re.IGNORECASE)
MIN_SCORE = 2
TOP_K = 3

RetrievalMode = Literal["summary", "keyword"]


@dataclass
class RetrievalResult:
    mode: RetrievalMode
    notes: list[dict]


def tokenize(text: str) -> set[str]:
    words = re.split(r"[^a-z0-9]+", text.lower().replace("'", ""))
    return {w for w in words if len(w) >= 3 and w not in STOPWORDS}


def retrieve_notes(notes: list[dict], client_id: str, question: str) -> RetrievalResult:
    client_notes = sorted((n for n in notes if n["clientId"] == client_id), key=lambda n: n["date"], reverse=True)

    if SUMMARY_PATTERN.search(question):
        return RetrievalResult("summary", client_notes[:TOP_K])

    question_tokens = tokenize(question)
    scored = []
    for note in client_notes:
        score = len(question_tokens & tokenize(note["text"]))
        if score >= MIN_SCORE:
            scored.append((score, note))
    scored.sort(key=lambda s: s[0], reverse=True)

    return RetrievalResult("keyword", [note for _, note in scored[:TOP_K]])
