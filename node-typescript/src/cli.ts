import { answerQuestion } from "./pipeline";
import { readTraceFile, TraceRecord } from "./tracing/tracer";

const USAGE = [
  "Usage:",
  '  npm run ask -- --adviser <id> --client <id> [--prompt v1|v2] "question"',
  "  npm run traces -- <traceId> | --last",
].join("\n");

function parseFlags(args: string[]): { flags: Record<string, string | boolean>; positional: string[] } {
  const flags: Record<string, string | boolean> = {};
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[arg.slice(2)] = next;
        i++;
      } else {
        flags[arg.slice(2)] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

async function ask(args: string[]): Promise<number> {
  const { flags, positional } = parseFlags(args);
  const adviser = flags.adviser;
  const client = flags.client;
  const question = positional.join(" ").trim();
  if (typeof adviser !== "string" || typeof client !== "string" || !question) {
    console.error(USAGE);
    return 2;
  }
  const promptVersion = typeof flags.prompt === "string" ? flags.prompt : "v1";
  const response = await answerQuestion(adviser, client, question, { promptVersion });
  console.log(`Status:    ${response.status}`);
  console.log(`Answer:    ${response.text}`);
  console.log(`Citations: ${response.citations.join(", ") || "(none)"}`);
  console.log(`Trace ID:  ${response.traceId}`);
  return 0;
}

function printTrace(trace: TraceRecord): void {
  console.log(`Trace ${trace.traceId}  started ${trace.startedAt}`);
  console.log(`  ${JSON.stringify(trace.attributes)}`);
  for (const span of trace.spans) {
    console.log(`\n[${span.at}] ${span.name}`);
    console.log(JSON.stringify(span.data, null, 2));
  }
}

function traces(args: string[]): number {
  const { flags, positional } = parseFlags(args);
  const all = readTraceFile();
  const trace = flags.last ? all[all.length - 1] : all.find((t) => t.traceId === positional[0]);
  if (!trace) {
    console.error(flags.last || positional[0] ? "Trace not found." : USAGE);
    return 1;
  }
  printTrace(trace);
  return 0;
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (command === "ask") return ask(rest);
  if (command === "traces") return traces(rest);
  console.error(USAGE);
  return 2;
}

main(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});
