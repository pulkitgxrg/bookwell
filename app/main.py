from contextlib import asynccontextmanager
from uuid import UUID, uuid4

from fastapi import Cookie, FastAPI, HTTPException, Response
from pydantic import BaseModel, Field

from app import db
from app.ai.context import ClinicContext
from app.chat import handle_message
from app.kb_routes import router as kb_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    db.close()


app = FastAPI(title="Bookwell - Your AI customer support", lifespan=lifespan)
app.include_router(kb_router)


class ChatRequest(BaseModel):
    message_id: UUID
    text: str = Field(min_length=1, max_length=1000)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/api/chat/{slug}")
def chat(
    slug: str, body: ChatRequest, response: Response, session_id: UUID | None = Cookie(default=None)
) -> dict:
    row = db.get_clinic(slug)
    if row is None:
        raise HTTPException(status_code=404, detail="Clinic not found")

    session_id = session_id or uuid4()
    response.set_cookie(
        "session_id", str(session_id), httponly=True, secure=True, samesite="lax",
        max_age=60 * 60 * 24 * 7,
    )
    clinic_id = str(row["id"])
    clinic = ClinicContext(id=clinic_id, name=row["name"], sections=db.list_sections(clinic_id))
    return handle_message(clinic, str(session_id), str(body.message_id), body.text)
