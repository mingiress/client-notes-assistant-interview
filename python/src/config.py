import json
from pathlib import Path


def _find_shared_dir() -> Path:
    for directory in Path(__file__).resolve().parents:
        candidate = directory / "shared"
        if (candidate / "data").is_dir():
            return candidate
    raise RuntimeError("Could not find the shared/ directory")


SHARED_DIR = _find_shared_dir()
PACKAGE_DIR = SHARED_DIR.parent / "python"
TRACE_FILE = PACKAGE_DIR / ".traces" / "traces.jsonl"
RESULTS_DIR = PACKAGE_DIR / "evals" / "results"
FIXTURES_FILE = SHARED_DIR / "llm-fixtures" / "responses.json"
GOLDEN_FILE = SHARED_DIR / "evals" / "golden.jsonl"


def _read_json(relative_path: str):
    return json.loads((SHARED_DIR / relative_path).read_text(encoding="utf-8"))


def load_clients() -> list[dict]:
    return _read_json("data/clients.json")


def load_notes() -> list[dict]:
    return _read_json("data/fileNotes.json")


def load_permissions() -> dict[str, list[str]]:
    return _read_json("data/permissions.json")


def load_system_prompt(version: str) -> str:
    return (SHARED_DIR / "prompts" / f"system.{version}.md").read_text(encoding="utf-8")
