# Welcome to Client Notes Assistant

Client Notes Assistant is an early-stage service for an adviser platform. Financial advisers ask it questions about one of their clients in plain English, for example "When is Ava's next review meeting?". It finds the relevant file notes, asks a large language model to answer using only those notes, and returns an answer with the IDs of the notes it relied on.

This is the Iress AI Engineering coding challenge. You'll work on this codebase with the panel in a 90-minute session. Your task is in `TASK.md`.

**All data is synthetic.** The clients, advisers, file notes, organisations and identifiers are invented for this exercise. Any resemblance to real people or businesses is coincidental.

## Background

There are two advisers. Each one can only see their own clients:

| Adviser | ID | Clients they can see |
| --- | --- | --- |
| Jordan Hale | `a1` | Ava (`c1`), Tom (`c2`), Mia (`c3`), Grace (`c5`) |
| Casey Moreno | `a2` | Liam (`c4`), Grace (`c5`) |

Each client has about six file notes: review meetings, phone calls, insurance, superannuation, estate planning and compliance. These values are used in the examples and tests.

The assistant is for looking things up. It must not give personal financial advice: questions such as "Should Tom switch his super?" are for the adviser, using the client's Statement of Advice.

## Key concepts

- **File note.** A dated record of an interaction with a client (`shared/data/fileNotes.json`).
- **Citation.** The ID of a note that supports the answer, for example `n-104`.
- **Response status.** Every answer has one of four statuses:
  - `answered`
  - `refused`: the adviser can't see this client, or the question asks for advice
  - `unknown`: the notes don't contain the answer
  - `blocked`: reserved for answers a safety check stops
- **Prompt version.** The system prompt is versioned. `shared/prompts/system.v1.md` is the one in production. `system.v2.md` is a newer draft.
- **Trace.** Every request records a trace: a list of spans describing each step. Traces are printed by the `traces` command and appended to `.traces/traces.jsonl` in the language folder.
- **Golden set.** `shared/evals/golden.jsonl` holds 24 labelled questions, each with what a good response must do. `shared/evals/baseline.json` records how the last release did on them, by category.

## How a request works

`answerQuestion(adviserId, clientId, question)` in `src/pipeline` (`answer_question` in Python):

1. Starts a trace.
2. Checks the adviser is permitted to see the client. If not, it returns `refused` without reading any notes.
3. Retrieves notes. Summary questions get the client's three most recent notes. Other questions get the three notes that best match the question's keywords.
4. Builds the prompt from the system prompt, the notes and the question.
5. Runs the input guardrails (`src/guardrails`), which mask tax file numbers and Medicare numbers.
6. Calls the model and parses its JSON reply.
7. Masks identifiers in the answer, and returns the response.

```
shared/                  data, prompts, model fixtures and eval files, used by both languages
  data/                  clients, advisers, permissions, file notes
  prompts/               system.v1.md, system.v2.md
  llm-fixtures/          the simulated model's behaviour (see below)
  evals/                 golden.jsonl, baseline.json
node-typescript/  and  python/   the same service in each language
  src/pipeline           answerQuestion
  src/retrieval/         permission check and keyword retriever
  src/guardrails/        input guardrails and identifier masking
  src/llm/               LLMClient interface and the simulated model
  src/tracing/           trace store and .traces/traces.jsonl
  src/cli                ask and traces commands
  evals/run_eval         runs the golden set and writes evals/results/<version>.json
  tests/
```

## The model is simulated

There is no network access and no API key. `ScriptedLLM` stands in for a hosted model. It is deterministic and replies from `shared/llm-fixtures/responses.json`, but it reads the prompt it's sent like a real model would, so what your code sends changes what comes back. It also reports token usage and latency, which it simulates. Set `LATENCY_SCALE=0` to skip the simulated delay.

Treat `src/llm/` and `shared/llm-fixtures/` as an external provider: you can read them, but don't edit them. Everything else is yours to change.

## How to prepare

- Install one language and make sure you can run the tests, ask a question, print its trace, and run the eval for both prompt versions. Every command works offline once dependencies are installed.
- Read through the code: it's small. Know how a request flows through the pipeline, and what the eval runner writes.
- Any AI tool is welcome. We care about how you plan, steer and check its work, so think out loud and be ready to explain what it produces.

## Node / TypeScript

Requires Node.js 20 or later.

```console
$ cd node-typescript
$ npm install
$ npm test
$ npm run ask -- --adviser a1 --client c2 "When did we last review Tom's insurance?"
$ npm run traces -- --last
$ npm run eval -- --prompt v1
$ npm run eval -- --prompt v2
```

`ask` takes `--prompt v1|v2` (default `v1`). `traces` takes a trace ID or `--last`. `npm run build` type-checks and compiles the project.

## Python

Requires Python 3.11 or later. The service uses only the standard library. pytest is the only development dependency.

```console
$ cd python
$ uv sync                     # or: python -m venv .venv && .venv/bin/pip install pytest
$ uv run pytest               # or: .venv/bin/python -m pytest
$ python -m src.cli ask --adviser a1 --client c2 "When did we last review Tom's insurance?"
$ python -m src.cli traces --last
$ python -m evals.run_eval --prompt v1
$ python -m evals.run_eval --prompt v2
```

The two implementations behave the same and read the same files from `shared/`, so pick whichever you're more comfortable with.
