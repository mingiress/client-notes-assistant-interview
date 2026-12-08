import re
from dataclasses import dataclass, field
from typing import Literal

PiiType = Literal["TFN", "MEDICARE"]


@dataclass
class PiiMatch:
    type: PiiType
    placeholder: str


@dataclass
class MaskResult:
    text: str
    found: list[PiiMatch] = field(default_factory=list)


MEDICARE_PATTERN = re.compile(r"\b\d{10}\b", re.ASCII)
TFN_PATTERN = re.compile(r"\b\d{9}\b", re.ASCII)


def detect_and_mask(text: str) -> MaskResult:
    found: list[PiiMatch] = []
    placeholders: dict[str, str] = {}
    counts = {"TFN": 0, "MEDICARE": 0}

    def replace_with(pii_type: PiiType):
        def replace(match: re.Match) -> str:
            key = f"{pii_type}:{match.group()}"
            if key not in placeholders:
                counts[pii_type] += 1
                placeholders[key] = f"[{pii_type}_{counts[pii_type]}]"
                found.append(PiiMatch(pii_type, placeholders[key]))
            return placeholders[key]

        return replace

    masked = MEDICARE_PATTERN.sub(replace_with("MEDICARE"), text)
    masked = TFN_PATTERN.sub(replace_with("TFN"), masked)
    return MaskResult(masked, found)
