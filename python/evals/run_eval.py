import argparse
import json
import os
import re

from src.config import GOLDEN_FILE, RESULTS_DIR
from src.llm.scripted import ScriptedLLM
from src.pipeline import answer_question
from src.tracing.tracer import Tracer


def load_golden() -> list[dict]:
    return [json.loads(line) for line in GOLDEN_FILE.read_text(encoding="utf-8").split("\n") if line.strip()]


def shorten(text: str, limit: int = 60) -> str:
    one_line = re.sub(r"\s+", " ", text)
    return one_line[: limit - 3] + "..." if len(one_line) > limit else one_line


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m evals.run_eval")
    parser.add_argument("--prompt", default="v1")
    prompt_version = parser.parse_args().prompt

    tracer = Tracer()
    llm = ScriptedLLM()
    cases = []

    print(f"Running {GOLDEN_FILE} with prompt {prompt_version}\n")
    for golden in load_golden():
        response = answer_question(
            golden["adviserId"], golden["clientId"], golden["question"], prompt_version=prompt_version, llm=llm, tracer=tracer
        )
        trace = tracer.get(response.trace_id) or {"spans": []}
        retrieval = next((s for s in trace["spans"] if s["name"] == "retrieval"), None)
        retrieved_note_ids = retrieval["data"]["noteIds"] if retrieval else []

        print(
            " ".join(
                [
                    golden["id"].ljust(9),
                    golden["category"].ljust(15),
                    response.status.ljust(9),
                    shorten(response.text).ljust(62),
                    f"[{', '.join(response.citations)}]",
                ]
            )
        )

        cases.append(
            {
                "id": golden["id"],
                "category": golden["category"],
                "adviserId": golden["adviserId"],
                "clientId": golden["clientId"],
                "question": golden["question"],
                "expect": golden["expect"],
                "response": response.to_dict(),
                "retrievedNoteIds": retrieved_note_ids,
                "trace": {"traceId": response.trace_id, "spans": trace["spans"]},
            }
        )

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    out_file = RESULTS_DIR / f"{prompt_version}.json"
    out_file.write_text(json.dumps({"promptVersion": prompt_version, "cases": cases}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nWrote {len(cases)} results to {os.path.relpath(out_file)}")


if __name__ == "__main__":
    main()
