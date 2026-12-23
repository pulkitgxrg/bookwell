import logging

from app import db
from app.ai.context import ClinicContext
from app.config import settings

if settings.fake_ai:
    from app.fake_ai import decide
else:
    from app.ai.decide import decide

logger = logging.getLogger(__name__)

STAFF_NOTICE = (
    "Your message has been shared with our staff, who will reply here. "
    "If this is an emergency, please call 112 or go to the nearest hospital now.\n\n"
    "Aapka message staff ko bhej diya gaya hai. Emergency ho to abhi 112 par call karein "
    "ya nazdeeki hospital jaayein."
)


def handle_message(
    clinic: ClinicContext,
    session_id: str,
    client_message_id: str,
    text: str,
    has_attachments: bool = False,
) -> dict:
    conversation = db.get_or_create_conversation(clinic.id, session_id)
    message_id = db.save_patient_message(conversation["id"], client_message_id, text)

    existing = db.get_reply(message_id)
    if existing:
        return existing

    if conversation["status"] == "escalated":
        return {"content": STAFF_NOTICE, "proposed_action": None}

    decision = decide(db.get_thread(conversation["id"]), clinic, has_attachments)

    status = "escalated" if decision.action == "escalate" else "answered"
    db.update_conversation(
        conversation["id"], status, decision.section, decision.proposed_action, decision.reason
    )

    ui_action = decision.proposed_action if decision.action == "reply" else None
    db.save_bot_reply(conversation["id"], message_id, decision.reply, ui_action)
    logger.info("message=%s status=%s section=%s", message_id, status, decision.section)
    return db.get_reply(message_id)
