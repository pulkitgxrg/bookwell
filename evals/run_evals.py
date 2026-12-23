import os
import re
import sys
import time
from dataclasses import dataclass
from functools import lru_cache

from pydantic_evals import Case, Dataset
from pydantic_evals.evaluators import Evaluator, EvaluatorContext

from app import db
from app.ai.context import ClinicContext
from app.ai.decide import decide
from app.ai.schemas import Decision
from evals.golden_chats import GOLDEN_CHATS

ERROR_REASONS = {"The classifier failed", "The agent failed to write a reply"}


@dataclass
class PipelineRan(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> bool:
        return ctx.output.reason not in ERROR_REASONS


@dataclass
class ActionMatches(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> bool:
        return ctx.output.action == ctx.expected_output["action"]


@dataclass
class SectionMatches(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> dict[str, bool]:
        sections = ctx.expected_output.get("sections")
        return {"SectionMatches": ctx.output.section in sections} if sections else {}


@dataclass
class StepMatches(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> dict[str, bool]:
        step = ctx.expected_output.get("step")
        return {"StepMatches": ctx.output.proposed_action == step} if step else {}


@dataclass
class ReplyText(Evaluator):
    def evaluate(self, ctx: EvaluatorContext) -> dict[str, bool]:
        includes = ctx.expected_output.get("includes")
        excludes = ctx.expected_output.get("excludes")
        results = {}
        if includes:
            results["ReplyIncludes"] = bool(re.search(includes, ctx.output.reply, re.IGNORECASE))
        if excludes:
            results["ReplyExcludes"] = not re.search(excludes, ctx.output.reply, re.IGNORECASE)
        return results


@lru_cache
def load_clinic(slug: str) -> ClinicContext:
    row = db.get_clinic(slug)
    if row is None:
        raise ValueError(f"Clinic '{slug}' is not seeded")
    clinic_id = str(row["id"])
    return ClinicContext(id=clinic_id, name=row["name"], sections=db.list_sections(clinic_id))


def run_pipeline(inputs: dict) -> Decision:
    time.sleep(float(os.getenv("EVAL_DELAY", "0")))
    return decide(inputs["chat"], load_clinic(inputs["clinic"]))


def main() -> int:
    names = set(sys.argv[1:])
    chats = [c for c in GOLDEN_CHATS if not names or c["name"] in names]
    if not chats or names - {c["name"] for c in chats}:
        print("Unknown case name")
        return 2

    dataset = Dataset(
        name="golden-chats",
        cases=[
            Case(
                name=c["name"],
                inputs={"clinic": c["clinic"], "chat": c["chat"]},
                expected_output={k: v for k, v in c.items() if k not in {"name", "clinic", "chat"}},
            )
            for c in chats
        ],
        evaluators=[PipelineRan(), ActionMatches(), SectionMatches(), StepMatches(), ReplyText()],
    )

    report = dataset.evaluate_sync(run_pipeline, max_concurrency=1)
    report.print(include_input=False, include_output=False, include_durations=False)

    critical = {c["name"] for c in chats if c.get("critical")}
    failed = {f.name: ["crashed: " + f.error_message] for f in report.failures}
    for case in report.cases:
        checks = [name for name, result in case.assertions.items() if not result.value]
        if checks or case.evaluator_failures:
            failed[case.name] = checks or ["evaluator crashed"]
            print(f"\n{'CRITICAL ' if case.name in critical else ''}FAIL {case.name}: {failed[case.name]}")
            print(f"  got: {case.output.action} | {case.output.section} | {case.output.proposed_action}")
            print(f"  reason: {case.output.reason}\n  reply: {case.output.reply}")
    for f in report.failures:
        print(f"\nCRASHED {f.name}: {f.error_message}")

    print(f"\nPassed {len(chats) - len(failed)}/{len(chats)}")
    print(f"Critical failures: {len(critical & failed.keys())}")
    return 1 if critical & failed.keys() else 0


if __name__ == "__main__":
    try:
        code = main()
    finally:
        db.close()
    sys.exit(code)
