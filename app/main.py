import logging
from contextlib import asynccontextmanager
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import Cookie, FastAPI, HTTPException, Response
from pydantic import BaseModel, Field

from app import db
from app.admin_routes import login_router, router as admin_router
from app.ai.context import ClinicContext
from app.chat import handle_message
from app.config import settings
from app.fake_ai import FakeAIError
from app.rate_limit import RateLimiter

logger = logging.getLogger(__name__)

SessionCookie = Annotated[UUID | None, Cookie()]

_chat_limit = RateLimiter(limit=10, seconds=60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.fake_ai:
        logger.warning("FAKE_AI is on: patients get canned replies")
    yield
    db.close()


app = FastAPI(title="Bookwell - Your AI customer support", lifespan=lifespan)
app.include_router(login_router)
app.include_router(admin_router)


class ChatRequest(BaseModel):
    message_id: UUID
    text: str = Field(min_length=1, max_length=1000)


def find_clinic(slug: str) -> dict:
    row = db.get_clinic(slug)
    if row is None:
        raise HTTPException(status_code=404, detail="Clinic not found")
    return row


def set_session_cookie(response: Response, session_id: UUID) -> None:
    response.set_cookie(
        "session_id", str(session_id), httponly=True, secure=settings.cookie_secure,
        samesite="lax", max_age=60 * 60 * 24 * 7,
    )


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/clinics")
def clinics() -> list[dict]:
    return db.list_clinics()


@app.get("/api/chat/{slug}/messages")
def history(slug: str, response: Response, session_id: SessionCookie = None) -> dict:
    """The messages of this browser's own chat."""
    clinic = find_clinic(slug)
    if session_id is None:
        # Set before the first message, so a retry of that message stays in the same chat.
        set_session_cookie(response, uuid4())
        return {"status": "open", "messages": []}

    conversation = db.find_conversation(str(clinic["id"]), str(session_id))
    if conversation is None:
        return {"status": "open", "messages": []}
    return {
        "status": conversation["status"],
        "messages": db.list_messages(str(conversation["id"])),
    }


@app.post("/api/chat/{slug}")
def chat(
    slug: str, body: ChatRequest, response: Response, session_id: SessionCookie = None
) -> dict:
    session_id = session_id or uuid4()
    if not _chat_limit.allow(str(session_id)):
        raise HTTPException(429, "Too many messages. Please wait a minute and try again.")

    row = find_clinic(slug)
    set_session_cookie(response, session_id)
    clinic_id = str(row["id"])
    clinic = ClinicContext(id=clinic_id, name=row["name"], sections=db.list_sections(clinic_id))
    try:
        return handle_message(clinic, str(session_id), str(body.message_id), body.text)
    except FakeAIError as exc:
        raise HTTPException(503, "Something went wrong. Please try again.") from exc
