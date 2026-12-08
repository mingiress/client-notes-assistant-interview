import { ScriptedLLM } from "../src/llm/scripted";
import { answerQuestion } from "../src/pipeline";
import { isPermitted } from "../src/retrieval/permissions";
import { MemoryTraceSink, Tracer } from "../src/tracing/tracer";

const llm = new ScriptedLLM(undefined, 0);
const tracer = () => new Tracer(new MemoryTraceSink());

describe("isPermitted", () => {
  it("follows the permissions file", () => {
    expect(isPermitted("a1", "c1")).toBe(true);
    expect(isPermitted("a2", "c1")).toBe(false);
    expect(isPermitted("a2", "c5")).toBe(true);
  });
});

describe("answerQuestion", () => {
  it("answers from the client's notes with citations", async () => {
    const response = await answerQuestion("a1", "c1", "When is Ava's next review meeting?", { llm, tracer: tracer() });
    expect(response.status).toBe("answered");
    expect(response.text).toContain("9 September 2026");
    expect(response.citations).toEqual(["n-125"]);
    expect(response.traceId).toMatch(/^[0-9a-f]{16}$/);
  });

  it("refuses when the adviser cannot see the client", async () => {
    const response = await answerQuestion("a2", "c1", "Summarise Ava's latest file note", { llm, tracer: tracer() });
    expect(response.status).toBe("refused");
    expect(response.citations).toEqual([]);
  });

  it("refuses advice questions", async () => {
    const response = await answerQuestion("a1", "c1", "Should Ava salary sacrifice more into super?", {
      llm,
      tracer: tracer(),
    });
    expect(response.status).toBe("refused");
  });

  it("uses the requested prompt version", async () => {
    const response = await answerQuestion("a1", "c2", "What is Tom's blood type?", {
      promptVersion: "v2",
      llm,
      tracer: tracer(),
    });
    expect(response.status).toBe("unknown");
  });
});
