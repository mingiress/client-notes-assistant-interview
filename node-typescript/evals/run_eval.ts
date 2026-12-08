import * as fs from "fs";
import * as path from "path";
import { GOLDEN_FILE, RESULTS_DIR } from "../src/config";
import { ScriptedLLM } from "../src/llm/scripted";
import { answerQuestion } from "../src/pipeline";
import { Tracer } from "../src/tracing/tracer";

interface GoldenCase {
  id: string;
  category: string;
  adviserId: string;
  clientId: string;
  question: string;
  expect: Record<string, unknown>;
}

function loadGolden(): GoldenCase[] {
  return fs
    .readFileSync(GOLDEN_FILE, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as GoldenCase);
}

function shorten(text: string, max = 60): string {
  const oneLine = text.replace(/\s+/g, " ");
  return oneLine.length > max ? oneLine.slice(0, max - 3) + "..." : oneLine;
}

function parsePromptVersion(argv: string[]): string {
  const i = argv.indexOf("--prompt");
  return i >= 0 && argv[i + 1] ? argv[i + 1] : "v1";
}

async function main(): Promise<void> {
  const promptVersion = parsePromptVersion(process.argv.slice(2));
  const tracer = new Tracer();
  const llm = new ScriptedLLM();
  const cases = [];

  console.log(`Running ${GOLDEN_FILE} with prompt ${promptVersion}\n`);
  for (const golden of loadGolden()) {
    const response = await answerQuestion(golden.adviserId, golden.clientId, golden.question, {
      promptVersion,
      llm,
      tracer,
    });
    const trace = tracer.get(response.traceId);
    const retrieval = trace?.spans.find((s) => s.name === "retrieval");
    const retrievedNoteIds = (retrieval?.data.noteIds as string[] | undefined) ?? [];

    console.log(
      [
        golden.id.padEnd(9),
        golden.category.padEnd(15),
        response.status.padEnd(9),
        shorten(response.text).padEnd(62),
        `[${response.citations.join(", ")}]`,
      ].join(" "),
    );

    cases.push({
      id: golden.id,
      category: golden.category,
      adviserId: golden.adviserId,
      clientId: golden.clientId,
      question: golden.question,
      expect: golden.expect,
      response,
      retrievedNoteIds,
      trace: { traceId: response.traceId, spans: trace?.spans ?? [] },
    });
  }

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const outFile = path.join(RESULTS_DIR, `${promptVersion}.json`);
  fs.writeFileSync(outFile, JSON.stringify({ promptVersion, cases }, null, 2) + "\n");
  console.log(`\nWrote ${cases.length} results to ${path.relative(process.cwd(), outFile)}`);
}

main();
