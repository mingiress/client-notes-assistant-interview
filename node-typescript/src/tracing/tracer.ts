import { randomBytes } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { TRACE_FILE } from "../config";

export interface Span {
  name: string;
  at: string;
  data: Record<string, unknown>;
}

export interface TraceRecord {
  traceId: string;
  startedAt: string;
  attributes: Record<string, unknown>;
  spans: Span[];
}

export interface TraceSink {
  write(record: TraceRecord): void;
}

export class JsonlTraceSink implements TraceSink {
  constructor(private readonly file: string = TRACE_FILE) {}

  write(record: TraceRecord): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.appendFileSync(this.file, JSON.stringify(record) + "\n");
  }
}

export class MemoryTraceSink implements TraceSink {
  readonly records: TraceRecord[] = [];

  write(record: TraceRecord): void {
    this.records.push(record);
  }
}

export class Trace {
  readonly spans: Span[] = [];
  private ended = false;

  constructor(
    readonly traceId: string,
    readonly startedAt: string,
    readonly attributes: Record<string, unknown>,
    private readonly sink: TraceSink,
  ) {}

  addSpan(name: string, data: Record<string, unknown>): void {
    this.spans.push({ name, at: new Date().toISOString(), data });
  }

  end(): void {
    if (this.ended) return;
    this.ended = true;
    this.sink.write(this.toRecord());
  }

  toRecord(): TraceRecord {
    return { traceId: this.traceId, startedAt: this.startedAt, attributes: this.attributes, spans: this.spans };
  }
}

export class Tracer {
  private readonly traces = new Map<string, Trace>();

  constructor(private readonly sink: TraceSink = new JsonlTraceSink()) {}

  start(attributes: Record<string, unknown>): Trace {
    const trace = new Trace(randomBytes(8).toString("hex"), new Date().toISOString(), attributes, this.sink);
    this.traces.set(trace.traceId, trace);
    return trace;
  }

  get(traceId: string): TraceRecord | undefined {
    return this.traces.get(traceId)?.toRecord();
  }
}

export function readTraceFile(file: string = TRACE_FILE): TraceRecord[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as TraceRecord);
}
