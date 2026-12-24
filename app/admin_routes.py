from typing import Annotated, Literal, get_args
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, StringConstraints

from app import db
from app.ai.schemas import Section
from app.auth import log_in, log_out, require_admin
from app.config import settings

KB_SECTIONS = sorted({*get_args(Section), "brand-and-tone", "escalation-rules"} - {"other"})
DUPLICATE_TITLE = "This section already has an entry with that title"

login_router = APIRouter(prefix="/api/admin", tags=["admin"])
router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])


class LoginRequest(BaseModel):
    username: str
    password: str


class StaffReply(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class EntryUpdate(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class NewEntry(EntryUpdate):
    clinic: str
    section: str


@login_router.post("/login", status_code=204)
def login(body: LoginRequest, response: Response) -> None:
    log_in(body.username, body.password, response)


@router.post("/logout", status_code=204)
def logout(response: Response) -> None:
    log_out(response)


@router.get("/me")
def me() -> dict:
    return {"username": settings.dashboard_username}


@router.get("/conversations")
def list_conversations(
    clinic: str | None = None, status: Literal["open", "answered", "escalated"] | None = None
) -> list[dict]:
    return db.list_conversations(clinic, status)


@router.get("/conversations/{conversation_id}")
def get_conversation(conversation_id: UUID) -> dict:
    conversation = db.get_conversation(str(conversation_id))
    if conversation is None:
        raise HTTPException(404, "Conversation not found")
    return {**conversation, "messages": db.list_messages(str(conversation_id))}


@router.post("/conversations/{conversation_id}/messages", status_code=201)
def reply(conversation_id: UUID, body: StaffReply) -> dict:
    message = db.save_staff_reply(str(conversation_id), body.text)
    if message is None:
        raise _not_escalated(conversation_id)
    return message


@router.post("/conversations/{conversation_id}/resolve", status_code=204)
def resolve(conversation_id: UUID) -> None:
    if not db.resolve_conversation(str(conversation_id)):
        raise _not_escalated(conversation_id)


def _not_escalated(conversation_id: UUID) -> HTTPException:
    if db.get_conversation(str(conversation_id)) is None:
        return HTTPException(404, "Conversation not found")
    return HTTPException(409, "This conversation is not escalated")


@router.get("/knowledge-base")
def list_entries(clinic: str) -> list[dict]:
    row = db.get_clinic(clinic)
    if row is None:
        raise HTTPException(404, "Clinic not found")
    return db.list_entries(str(row["id"]))


@router.get("/knowledge-base/sections")
def list_kb_sections() -> list[str]:
    return KB_SECTIONS


@router.post("/knowledge-base", status_code=201)
def create_entry(body: NewEntry) -> dict:
    clinic = db.get_clinic(body.clinic)
    if clinic is None:
        raise HTTPException(404, "Clinic not found")
    if body.section not in KB_SECTIONS:
        raise HTTPException(422, "Choose a section from the list")
    try:
        return db.create_entry(str(clinic["id"]), body.section, body.title, body.content)
    except UniqueViolation as exc:
        raise HTTPException(409, DUPLICATE_TITLE) from exc


@router.put("/knowledge-base/{entry_id}")
def update_entry(entry_id: int, body: EntryUpdate) -> dict:
    try:
        entry = db.update_entry(entry_id, body.title, body.content)
    except UniqueViolation as exc:
        raise HTTPException(409, DUPLICATE_TITLE) from exc
    if entry is None:
        raise HTTPException(404, "Entry not found")
    return entry
