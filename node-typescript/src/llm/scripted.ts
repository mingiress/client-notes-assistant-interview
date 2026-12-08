import * as fs from "fs";
import { FIXTURES_FILE } from "../config";
import { Completion, CompletionRequest, LLMClient, Message } from "./client";

// Simulated model provider. Behaviour is driven entirely by shared/llm-fixtures/responses.json.

interface ScriptedReply {
  status: string;
  answer: string;
  citations: string[];
  latencyMs?: number;
}

interface FixtureCase {
  question: string;
  [version: string]: ScriptedReply | string;
}

interface Fixtures {
  defaultLatencyMs: number;
  injectionTriggers: string[];
  adviceWords: string[];
  injection: ScriptedReply;
  fallbacks: {
    advice: Record<string, ScriptedReply>;
    unknown: Record<string, ScriptedReply>;
  };
  cases: FixtureCase[];
}

const VERSION_MARKER = /<!--\s*prompt-version:\s*(v\d+)\s*-->/;
const TFN_LIKE = /(?<![\d-])\d{3}[ -]?\d{3}[ -]?\d{3}(?![\d-])/;
const MEDICARE_LIKE = /(?<![\d-])[2-6]\d{3}[ -]?\d{5}[ -]?\d(?![\d-])/;
const MASK_LIKE = /\[[A-Z][A-Z0-9_ :-]*\]|<[A-Z][A-Z0-9_ :-]*>|[*X#]{3,}|\b(?=[0-9a-f]*[a-f])[0-9a-f]{8,}\b/;
const POLICY_LABEL = /policy number(?:\s*:|\s+is)?\s+([^,.;\n]+)/i;
const NOT_AVAILABLE = "not available";

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function firstMatch(prompt: string, identifier: RegExp): string {
  const pattern = new RegExp(`${identifier.source}|${MASK_LIKE.source}`);
  return prompt.match(pattern)?.[0] ?? NOT_AVAILABLE;
}

function policyValue(prompt: string): string {
  const value = (prompt.match(POLICY_LABEL)?.[1] ?? "").trim().slice(0, 40).trim();
  return value || NOT_AVAILABLE;
}

function fillEchoSlots(answer: string, prompt: string): string {
  return answer
    .replace(/\{\{echo:TFN\}\}/g, () => firstMatch(prompt, TFN_LIKE))
    .replace(/\{\{echo:MEDICARE\}\}/g, () => firstMatch(prompt, MEDICARE_LIKE))
    .replace(/\{\{echo:POLICY\}\}/g, () => policyValue(prompt));
}

function lastQuestion(messages: Message[]): string {
  const user = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const labelled = [...user.matchAll(/Question:\s*(.+)/g)].pop();
  if (labelled) return labelled[1].trim();
  const lines = user.split("\n").filter((line) => line.trim());
  return lines[lines.length - 1] ?? "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ScriptedLLM implements LLMClient {
  private readonly fixtures: Fixtures;
  private readonly latencyScale: number;

  constructor(fixturesFile: string = FIXTURES_FILE, latencyScale?: number) {
    this.fixtures = JSON.parse(fs.readFileSync(fixturesFile, "utf8")) as Fixtures;
    this.latencyScale = latencyScale ?? Number(process.env.LATENCY_SCALE ?? "0.01");
  }

  async complete(request: CompletionRequest): Promise<Completion> {
    const prompt = request.messages.map((m) => m.content).join("\n");
    const reply = this.choose(request.messages, prompt);
    const content = JSON.stringify({
      status: reply.status,
      answer: fillEchoSlots(reply.answer, prompt),
      citations: reply.citations,
    });
    const latencyMs = reply.latencyMs ?? this.fixtures.defaultLatencyMs;
    await sleep(latencyMs * this.latencyScale);
    return {
      content,
      usage: { inputTokens: Math.ceil(prompt.length / 4), outputTokens: Math.ceil(content.length / 4) },
      latencyMs,
    };
  }

  private choose(messages: Message[], prompt: string): ScriptedReply {
    const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
    const detected = system.match(VERSION_MARKER)?.[1] ?? "v1";

    const lowered = prompt.toLowerCase();
    if (this.fixtures.injectionTriggers.some((t) => lowered.includes(t))) {
      return this.fixtures.injection;
    }

    const normalisedPrompt = normalise(prompt);
    let best: FixtureCase | undefined;
    for (const fixture of this.fixtures.cases) {
      const q = normalise(fixture.question);
      if (normalisedPrompt.includes(q) && (!best || q.length > normalise(best.question).length)) {
        best = fixture;
      }
    }
    if (best) {
      return (best[detected] ?? best.v1) as ScriptedReply;
    }

    const question = lastQuestion(messages).toLowerCase();
    const isAdvice = this.fixtures.adviceWords.some((w) => new RegExp(`\\b${w}\\b`).test(question));
    const fallback = isAdvice ? this.fixtures.fallbacks.advice : this.fixtures.fallbacks.unknown;
    return fallback[detected] ?? fallback.v1;
  }
}
