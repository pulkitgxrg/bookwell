"""Canned decisions for working on the UI without calling Gemini. Used when FAKE_AI=true.

What the latest patient message contains decides the result:
  "error"             fails the first time, then works when the same message is retried
  "staff" or "human"  escalates
  "book"              replies with the start-booking step
  anything else       a normal reply
"""

from app.ai.context import ClinicContext
from app.ai.schemas import Decision

_failed: set[str] = set()


class FakeAIError(Exception):
    pass


def decide(thread: str, clinic: ClinicContext, has_attachments: bool = False) -> Decision:
    text = [line for line in thread.splitlines() if line.startswith("Patient: ")][-1].lower()

    if "error" in text:
        if thread not in _failed:
            _failed.add(thread)
            raise FakeAIError("Canned error")
        _failed.remove(thread)

    if "staff" in text or "human" in text:
        return Decision(
            action="escalate",
            section="other",
            reply="[Test reply] A staff member will reply here.",
            reason="[Test reason] The patient asked for a person",
            proposed_action="cancel-booking",
        )
    if "book" in text:
        return Decision(
            action="reply",
            section="appointments",
            reply="[Test reply] This is where the booking steps would start.",
            reason="[Test reason] New booking",
            proposed_action="start-booking",
        )
    return Decision(
        action="reply",
        section="other",
        reply=f"[Test reply] This is a canned answer from {clinic.name}.\nIt has a second line.",
        reason="[Test reason] Canned answer",
    )
