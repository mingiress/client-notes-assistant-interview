import { loadNotes } from "../src/config";
import { retrieveNotes, tokenize } from "../src/retrieval/retriever";

const notes = loadNotes();

describe("tokenize", () => {
  it("lowercases, drops apostrophes, short words and stopwords", () => {
    expect([...tokenize("When is Ava's next review?")].sort()).toEqual(["avas", "next", "review"]);
  });
});

describe("retrieveNotes", () => {
  it("returns the best keyword matches for the client", () => {
    const result = retrieveNotes(notes, "c1", "When is Ava's next review meeting?");
    expect(result.mode).toBe("keyword");
    expect(result.notes[0].id).toBe("n-125");
    expect(result.notes.every((n) => n.clientId === "c1")).toBe(true);
  });

  it("returns the three most recent notes for summary questions", () => {
    const result = retrieveNotes(notes, "c5", "Summarise Grace's recent notes");
    expect(result.mode).toBe("summary");
    expect(result.notes.map((n) => n.id)).toEqual(["n-129", "n-126", "n-123"]);
  });

  it("returns nothing when no note scores high enough", () => {
    expect(retrieveNotes(notes, "c2", "What is Tom's blood type?").notes).toEqual([]);
  });
});
