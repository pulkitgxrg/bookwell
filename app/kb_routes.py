import secrets
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import BaseModel, StringConstraints

from app import kb
from app.config import settings


def require_dashboard_login(
    credentials: Annotated[HTTPBasicCredentials, Depends(HTTPBasic())],
) -> None:
    if not settings.dashboard_password:
        raise HTTPException(503, "DASHBOARD_PASSWORD is not set")
    user_ok = secrets.compare_digest(
        credentials.username.encode(), settings.dashboard_username.encode()
    )
    password_ok = secrets.compare_digest(
        credentials.password.encode(), settings.dashboard_password.encode()
    )
    if not (user_ok and password_ok):
        raise HTTPException(
            401, "Incorrect login", headers={"WWW-Authenticate": "Basic"}
        )


router = APIRouter(
    prefix="/clinics/{clinic_id}/kb",
    tags=["knowledge base"],
    dependencies=[Depends(require_dashboard_login)],
)


class EntryInput(BaseModel):
    section: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
    ]
    content: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)
    ]


@router.get("")
def list_entries(clinic_id: UUID) -> list[kb.Entry]:
    return kb.list_entries(clinic_id)


@router.put("")
def save_entry(clinic_id: UUID, entry: EntryInput) -> kb.Entry:
    """Create an entry, or replace the one with the same section and title."""
    try:
        return kb.save_entry(clinic_id, entry.section, entry.title, entry.content)
    except psycopg.errors.ForeignKeyViolation as exc:
        raise HTTPException(404, "Clinic not found") from exc


@router.delete("/{entry_id}", status_code=204)
def delete_entry(clinic_id: UUID, entry_id: int) -> None:
    if not kb.delete_entry(clinic_id, entry_id):
        raise HTTPException(404, "Entry not found")
