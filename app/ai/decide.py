import logging

from app.ai.agent import write_reply
from app.ai.classifier import classify
from app.ai.context import ClinicContext
from app.ai.rules import PATIENT_STEPS, resolve_issue
from app.ai.schemas import Decision

logger = logging.getLogger(__name__)

FALLBACK_REPLY = (
    "Sorry, I couldn't process your message. A staff member will reply as soon as possible. "
    "If this is an emergency, please call 112 or go to the nearest hospital now.\n\n"
    "Maaf kijiye, aapka message process nahi ho paya. Hamara staff jaldi reply karega. "
    "Emergency ho to abhi 112 par call karein ya nazdeeki hospital jaayein."
)


def decide(thread: str, clinic: ClinicContext, has_attachments: bool = False) -> Decision:
    """Run the AI steps for one chat thread. The models propose, this function decides."""
    try:
        classification = classify(thread, clinic)
    except Exception:
        logger.exception("Classifier failed clinic=%s", clinic.id)
        return Decision(
            action="escalate",
            section="other",
            reply=FALLBACK_REPLY,
            reason="The classifier failed",
        )

    def escalate(reason: str, proposed_action: str | None = None) -> Decision:
        return Decision(
            action="escalate",
            section=classification.section,
            reply=classification.acknowledgement,
            reason=reason,
            proposed_action=proposed_action,
        )

    if classification.needs_human:
        return escalate(classification.reason)
    if has_attachments:
        return escalate("The message has attachments, such as a prescription or report")

    try:
        answer = write_reply(thread, classification.section, classification.language, clinic)
    except Exception:
        logger.exception("Agent failed clinic=%s", clinic.id)
        return escalate("The agent failed to write a reply")

    if answer.gives_medical_advice:
        return escalate("The reply gives medical advice")
    if answer.action == "escalate":
        return escalate(answer.reasoning)
    if not answer.enough_information:
        return escalate("The knowledge base does not answer this")

    step = None
    if answer.issue:
        step = resolve_issue(answer.issue)
        if step not in PATIENT_STEPS:
            return escalate(f"Next step: {step}", proposed_action=step)
    if answer.promises_an_action:
        return escalate("The reply promises an action")

    return Decision(
        action="reply",
        section=classification.section,
        reply=answer.reply,
        reason=answer.reasoning,
        proposed_action=step,
    )