import { FileNote } from "../types";

const STOPWORDS = new Set(
  (
    "the and for are was were has have had what when who whom which where why how can could would " +
    "should will you your our his her him she they them their its with from into about this that " +
    "these those any tell give show please does did there been being also than then"
  ).split(" "),
);

const SUMMARY_PATTERN = /summar|recent|latest/i;
const MIN_SCORE = 2;
const TOP_K = 3;

export type RetrievalMode = "summary" | "keyword";

export interface RetrievalResult {
  mode: RetrievalMode;
  notes: FileNote[];
}

export function tokenize(text: string): Set<string> {
  const words = text.toLowerCase().replace(/'/g, "").split(/[^a-z0-9]+/);
  return new Set(words.filter((w) => w.length >= 3 && !STOPWORDS.has(w)));
}

function newestFirst(a: FileNote, b: FileNote): number {
  if (a.date === b.date) return 0;
  return a.date < b.date ? 1 : -1;
}

export function retrieveNotes(notes: FileNote[], clientId: string, question: string): RetrievalResult {
  const clientNotes = notes.filter((n) => n.clientId === clientId).sort(newestFirst);

  if (SUMMARY_PATTERN.test(question)) {
    return { mode: "summary", notes: clientNotes.slice(0, TOP_K) };
  }

  const questionTokens = tokenize(question);
  const scored = clientNotes
    .map((note) => {
      const noteTokens = tokenize(note.text);
      let score = 0;
      for (const token of questionTokens) {
        if (noteTokens.has(token)) score += 1;
      }
      return { note, score };
    })
    .filter((s) => s.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score);

  return { mode: "keyword", notes: scored.slice(0, TOP_K).map((s) => s.note) };
}
