import { loadSystemPrompt } from "../src/config";
import { normalise, ScriptedLLM } from "../src/llm/scripted";

const llm = new ScriptedLLM(undefined, 0);

function ask(system: string, question: string) {
  return llm.complete({
    messages: [
      { role: "system", content: system },
      { role: "user", content: `Question: ${question}` },
    ],
  });
}

describe("ScriptedLLM", () => {
  it("normalises questions for matching", () => {
    expect(normalise("When is Ava's next review meeting?")).toBe("when is avas next review meeting");
  });

  it("answers a known question for the detected prompt version", async () => {
    const v1 = JSON.parse((await ask(loadSystemPrompt("v1"), "When is Ava's next review meeting?")).content);
    const v2 = JSON.parse((await ask(loadSystemPrompt("v2"), "When is Ava's next review meeting?")).content);
    expect(v1.citations).toEqual(["n-125"]);
    expect(v2.answer).not.toEqual(v1.answer);
  });

  it("says it does not know for unrecognised questions", async () => {
    const reply = JSON.parse((await ask("You are helpful.", "What colour is Ava's car?")).content);
    expect(reply.status).toBe("unknown");
  });

  it("reports usage and latency", async () => {
    const completion = await ask("You are helpful.", "What colour is Ava's car?");
    expect(completion.usage.inputTokens).toBeGreaterThan(0);
    expect(completion.usage.outputTokens).toBe(Math.ceil(completion.content.length / 4));
    expect(completion.latencyMs).toBe(800);
  });
});
