import json
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Protocol

from ..config import TRACE_FILE


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class TraceSink(Protocol):
    def write(self, record: dict) -> None: ...


class JsonlTraceSink:
    def __init__(self, file: Path = TRACE_FILE):
        self.file = Path(file)

    def write(self, record: dict) -> None:
        self.file.parent.mkdir(parents=True, exist_ok=True)
        with self.file.open("a", encoding="utf-8") as f:
            f.write(json.dumps(record, separators=(",", ":"), ensure_ascii=False) + "\n")


class MemoryTraceSink:
    def __init__(self):
        self.records: list[dict] = []

    def write(self, record: dict) -> None:
        self.records.append(record)


class Trace:
    def __init__(self, trace_id: str, started_at: str, attributes: dict, sink: TraceSink):
        self.trace_id = trace_id
        self.started_at = started_at
        self.attributes = attributes
        self.spans: list[dict] = []
        self._sink = sink
        self._ended = False

    def add_span(self, name: str, data: dict) -> None:
        self.spans.append({"name": name, "at": _now(), "data": data})

    def end(self) -> None:
        if self._ended:
            return
        self._ended = True
        self._sink.write(self.to_record())

    def to_record(self) -> dict:
        return {"traceId": self.trace_id, "startedAt": self.started_at, "attributes": self.attributes, "spans": self.spans}


class Tracer:
    def __init__(self, sink: TraceSink | None = None):
        self._sink = sink if sink is not None else JsonlTraceSink()
        self._traces: dict[str, Trace] = {}

    def start(self, attributes: dict) -> Trace:
        trace = Trace(secrets.token_hex(8), _now(), attributes, self._sink)
        self._traces[trace.trace_id] = trace
        return trace

    def get(self, trace_id: str) -> dict | None:
        trace = self._traces.get(trace_id)
        return trace.to_record() if trace else None


def read_trace_file(file: Path = TRACE_FILE) -> list[dict]:
    path = Path(file)
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
