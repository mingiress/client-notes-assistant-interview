import * as fs from "fs";
import * as path from "path";
import { Client, FileNote } from "./types";

function findSharedDir(): string {
  let dir = __dirname;
  for (;;) {
    const candidate = path.join(dir, "shared");
    if (fs.existsSync(path.join(candidate, "data"))) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error("Could not find the shared/ directory");
    }
    dir = parent;
  }
}

export const SHARED_DIR = findSharedDir();
export const PACKAGE_DIR = path.join(path.dirname(SHARED_DIR), "node-typescript");
export const TRACE_FILE = path.join(PACKAGE_DIR, ".traces", "traces.jsonl");
export const RESULTS_DIR = path.join(PACKAGE_DIR, "evals", "results");
export const FIXTURES_FILE = path.join(SHARED_DIR, "llm-fixtures", "responses.json");
export const GOLDEN_FILE = path.join(SHARED_DIR, "evals", "golden.jsonl");

function readJson<T>(relativePath: string): T {
  return JSON.parse(fs.readFileSync(path.join(SHARED_DIR, relativePath), "utf8")) as T;
}

export function loadClients(): Client[] {
  return readJson<Client[]>("data/clients.json");
}

export function loadNotes(): FileNote[] {
  return readJson<FileNote[]>("data/fileNotes.json");
}

export function loadPermissions(): Record<string, string[]> {
  return readJson<Record<string, string[]>>("data/permissions.json");
}

export function loadSystemPrompt(version: string): string {
  return fs.readFileSync(path.join(SHARED_DIR, "prompts", `system.${version}.md`), "utf8");
}
