from src.config import load_notes
from src.retrieval.retriever import retrieve_notes, tokenize

NOTES = load_notes()


def test_tokenize_drops_apostrophes_short_words_and_stopwords():
    assert sorted(tokenize("When is Ava's next review?")) == ["avas", "next", "review"]


def test_returns_best_keyword_matches_for_the_client():
    result = retrieve_notes(NOTES, "c1", "When is Ava's next review meeting?")
    assert result.mode == "keyword"
    assert result.notes[0]["id"] == "n-125"
    assert all(n["clientId"] == "c1" for n in result.notes)


def test_returns_three_most_recent_notes_for_summary_questions():
    result = retrieve_notes(NOTES, "c5", "Summarise Grace's recent notes")
    assert result.mode == "summary"
    assert [n["id"] for n in result.notes] == ["n-129", "n-126", "n-123"]


def test_returns_nothing_when_no_note_scores_high_enough():
    assert retrieve_notes(NOTES, "c2", "What is Tom's blood type?").notes == []
