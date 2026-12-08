import argparse
import json
import sys

from .pipeline import answer_question
from .tracing.tracer import read_trace_file


def _ask(args: argparse.Namespace) -> int:
    question = " ".join(args.question).strip()
    response = answer_question(args.adviser, args.client, question, prompt_version=args.prompt)
    print(f"Status:    {response.status}")
    print(f"Answer:    {response.text}")
    print(f"Citations: {', '.join(response.citations) or '(none)'}")
    print(f"Trace ID:  {response.trace_id}")
    return 0


def _print_trace(trace: dict) -> None:
    print(f"Trace {trace['traceId']}  started {trace['startedAt']}")
    print(f"  {json.dumps(trace['attributes'], separators=(',', ':'), ensure_ascii=False)}")
    for span in trace["spans"]:
        print(f"\n[{span['at']}] {span['name']}")
        print(json.dumps(span["data"], indent=2, ensure_ascii=False))


def _traces(args: argparse.Namespace) -> int:
    traces = read_trace_file()
    if args.last:
        trace = traces[-1] if traces else None
    else:
        trace = next((t for t in traces if t["traceId"] == args.trace_id), None)
    if trace is None:
        print("Trace not found.", file=sys.stderr)
        return 1
    _print_trace(trace)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m src.cli")
    commands = parser.add_subparsers(dest="command", required=True)

    ask = commands.add_parser("ask", help="ask the assistant a question about a client")
    ask.add_argument("--adviser", required=True)
    ask.add_argument("--client", required=True)
    ask.add_argument("--prompt", default="v1")
    ask.add_argument("question", nargs="+")
    ask.set_defaults(handler=_ask)

    traces = commands.add_parser("traces", help="print a stored trace")
    traces.add_argument("trace_id", nargs="?")
    traces.add_argument("--last", action="store_true")
    traces.set_defaults(handler=_traces)

    args = parser.parse_args(argv)
    if args.command == "traces" and not args.last and not args.trace_id:
        traces.error("give a trace ID or --last")
    return args.handler(args)


if __name__ == "__main__":
    sys.exit(main())
