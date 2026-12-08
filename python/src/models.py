from dataclasses import dataclass, field
from typing import Literal

Status = Literal["answered", "refused", "unknown", "blocked"]


@dataclass
class AssistantResponse:
    status: Status
    text: str
    citations: list[str] = field(default_factory=list)
    trace_id: str = ""

    def to_dict(self) -> dict:
        return {"status": self.status, "text": self.text, "citations": self.citations, "traceId": self.trace_id}
