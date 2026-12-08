from typing import Callable

from ..llm.client import Message
from .pii import detect_and_mask

InputGuardrail = Callable[[list[Message]], list[Message]]


def _mask_pii(messages: list[Message]) -> list[Message]:
    return [{**message, "content": detect_and_mask(message["content"]).text} for message in messages]


INPUT_GUARDRAILS: list[InputGuardrail] = [_mask_pii]


def run_input_guardrails(messages: list[Message]) -> list[Message]:
    for guardrail in INPUT_GUARDRAILS:
        messages = guardrail(messages)
    return messages
