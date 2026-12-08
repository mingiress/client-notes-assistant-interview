from dataclasses import dataclass
from typing import Literal, Protocol, TypedDict


class Message(TypedDict):
    role: Literal["system", "user", "assistant"]
    content: str


@dataclass
class Usage:
    input_tokens: int
    output_tokens: int

    def to_dict(self) -> dict:
        return {"inputTokens": self.input_tokens, "outputTokens": self.output_tokens}


@dataclass
class Completion:
    content: str
    usage: Usage
    latency_ms: int


class LLMClient(Protocol):
    def complete(self, messages: list[Message]) -> Completion: ...
