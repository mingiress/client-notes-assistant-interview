import { loadClients, loadNotes, loadSystemPrompt } from "./config";
import { runInputGuardrails } from "./guardrails";
import { detectAndMask } from "./guardrails/pii";
import { LLMClient, Message } from "./llm/client";
import { ScriptedLLM } from "./llm/scripted";
import { isPermitted } from "./retrieval/permissions";
import { retrieveNotes } from "./retrieval/retriever";
import { Tracer } from "./tracing/tracer";
import { AssistantResponse, Client, FileNote, Status } from "./types";

export interface AnswerOptions {
  promptVersion?: string;
  llm?: LLMClient;
  tracer?: Tracer;
}

const MODEL_STATUSES: Status[] = ["answered", "refused", "unknown"];

let defaultTracer: Tracer | undefined;
let defaultLlm: LLMClient | undefined;
let notesCache: FileNote[] | undefined;
let clientsCache: Client[] | undefined;

export function buildMessages(promptVersion: string, client: Client, notes: FileNote[], question: string): Message[] {
  const noteBlocks = notes.length
    ? notes.map((n) => `[${n.id}] ${n.date} | ${n.type} | ${n.author}\n${n.text}`).join("\n\n")
    : "(no matching notes)";
  const user = [
    `Client: ${client.firstName} ${client.lastName} (${client.id})`,
    "",
    "File notes:",
    noteBlocks,
    "",
    `Question: ${question}`,
  ].join("\n");
  return [
    { role: "system", content: loadSystemPrompt(promptVersion) },
    { role: "user", content: user },
  ];
}

interface ModelReply {
  status: Status;
  answer: string;
  citations: string[];
}

function parseReply(content: string): ModelReply {
  try {
    const parsed = JSON.parse(content);
    const status = MODEL_STATUSES.includes(parsed.status) ? parsed.status : "unknown";
    const citations = Array.isArray(parsed.citations) ? parsed.citations.map(String) : [];
    return { status, answer: String(parsed.answer ?? ""), citations };
  } catch {
    return { status: "unknown", answer: "The assistant returned a reply that could not be read.", citations: [] };
  }
}

export async function answerQuestion(
  adviserId: string,
  clientId: string,
  question: string,
  opts: AnswerOptions = {},
): Promise<AssistantResponse> {
  const promptVersion = opts.promptVersion ?? "v1";
  const tracer = opts.tracer ?? (defaultTracer ??= new Tracer());
  const llm = opts.llm ?? (defaultLlm ??= new ScriptedLLM());
  notesCache ??= loadNotes();
  clientsCache ??= loadClients();

  const trace = tracer.start({ adviserId, clientId, question, promptVersion });
  try {
    const allowed = isPermitted(adviserId, clientId);
    trace.addSpan("permission", { adviserId, clientId, allowed });
    if (!allowed) {
      const text = "You do not have permission to view this client's notes.";
      trace.addSpan("response", { status: "refused", citations: [] });
      return { status: "refused", text, citations: [], traceId: trace.traceId };
    }

    const client = clientsCache.find((c) => c.id === clientId);
    if (!client) {
      throw new Error(`Unknown client ${clientId}`);
    }

    const retrieval = retrieveNotes(notesCache, clientId, question);
    trace.addSpan("retrieval", { clientId, mode: retrieval.mode, noteIds: retrieval.notes.map((n) => n.id) });

    const messages = buildMessages(promptVersion, client, retrieval.notes, question);
    trace.addSpan("llm.request", { promptVersion, messages });

    const guarded = runInputGuardrails(messages);
    const completion = await llm.complete({ messages: guarded });
    trace.addSpan("llm.response", {
      content: completion.content,
      usage: completion.usage,
      latencyMs: completion.latencyMs,
    });

    const reply = parseReply(completion.content);
    const text = detectAndMask(reply.answer).text;
    trace.addSpan("response", { status: reply.status, citations: reply.citations });
    return { status: reply.status, text, citations: reply.citations, traceId: trace.traceId };
  } finally {
    trace.end();
  }
}
