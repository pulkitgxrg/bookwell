"""Clinic knowledge base: short entries, written by the clinic.

For administrative information and the bot's own rules (tone, escalation).
Each clinic's whole knowledge base is small enough to give to the agent in
full, so there is no search step and no embeddings.

Slots, prices and report status don't belong here. Query those with SQL.
"""

from datetime import datetime
from uuid import UUID

import psycopg
from psycopg.rows import class_row
from pydantic import BaseModel

from app.config import settings


class Entry(BaseModel):
    id: int
    section: str
    title: str
    content: str
    updated_at: datetime


def save_entry(clinic_id: UUID, section: str, title: str, content: str) -> Entry:
    """Create an entry, or replace the one with this section and title."""
    with psycopg.connect(settings.database_url, row_factory=class_row(Entry)) as conn:
        return conn.execute(
            """
            INSERT INTO public.knowledge_base (clinic_id, section, title, content)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (clinic_id, section, title) DO UPDATE
            SET content = EXCLUDED.content,
                updated_at = NOW()
            RETURNING id, section, title, content, updated_at;
            """,
            (clinic_id, section, title, content),
        ).fetchone()


def list_entries(clinic_id: UUID) -> list[Entry]:
    with psycopg.connect(settings.database_url, row_factory=class_row(Entry)) as conn:
        return conn.execute(
            """
            SELECT id, section, title, content, updated_at
            FROM public.knowledge_base
            WHERE clinic_id = %s ORDER BY section, id
            """,
            (clinic_id,),
        ).fetchall()


def delete_entry(clinic_id: UUID, entry_id: int) -> bool:
    with psycopg.connect(settings.database_url) as conn:
        cursor = conn.execute(
            "DELETE FROM public.knowledge_base" \
            "WHERE clinic_id = %s AND id = %s",
            (clinic_id, entry_id),
        )
        return cursor.rowcount > 0


def as_text(clinic_id: UUID) -> str:
    """The clinic's whole knowledge base as Markdown, for the agent's instructions."""
    parts = []
    section = None
    for entry in list_entries(clinic_id):
        if entry.section != section:
            section = entry.section
            parts.append(f"# {section}")
        parts.append(f"## {entry.title}\n{entry.content}")
    return "\n\n".join(parts)
