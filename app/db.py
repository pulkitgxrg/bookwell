from contextlib import AbstractContextManager

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import settings

_pool = ConnectionPool(
    settings.database_url,
    min_size=1,
    max_size=5,
    open=False,
    kwargs={"row_factory": dict_row, "autocommit": True},
)


def connect() -> AbstractContextManager[Connection]:
    _pool.open()
    return _pool.connection()


def close() -> None:
    _pool.close()


def get_clinic(slug: str) -> dict | None:
    with connect() as conn:
        return conn.execute(
            "SELECT id, name FROM clinics "
            "WHERE slug = %s", (slug,)
        ).fetchone()


def list_sections(clinic_id: str) -> list[str]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT DISTINCT section FROM knowledge_base "
            "WHERE clinic_id = %s ORDER BY section",
            (clinic_id,),
        ).fetchall()
    return [row["section"] for row in rows]


def get_section(clinic_id: str, section: str) -> list[dict]:
    with connect() as conn:
        return conn.execute(
            "SELECT title, content FROM knowledge_base "
            "WHERE clinic_id = %s AND section = %s ORDER BY id",
            (clinic_id, section),
        ).fetchall()


def get_or_create_conversation(clinic_id: str, session_id: str) -> dict:
    with connect() as conn:
        return conn.execute(
            "INSERT INTO conversations (clinic_id, session_id) VALUES (%s, %s) "
            "ON CONFLICT (clinic_id, session_id) DO UPDATE SET updated_at = NOW() "
            "RETURNING id, status",
            (clinic_id, session_id),
        ).fetchone()


def save_patient_message(conversation_id: str, client_message_id: str, content: str) -> int:
    with connect() as conn:
        row = conn.execute(
            "INSERT INTO messages (conversation_id, client_message_id, sender, content) "
            "VALUES (%s, %s, 'patient', %s) "
            "ON CONFLICT (conversation_id, client_message_id) "
            "DO UPDATE SET client_message_id = excluded.client_message_id RETURNING id",
            (conversation_id, client_message_id, content),
        ).fetchone()
    return row["id"]


def get_reply(message_id: int) -> dict | None:
    with connect() as conn:
        return conn.execute(
            "SELECT content, proposed_action FROM messages "
            "WHERE reply_to = %s", (message_id,)
        ).fetchone()


def save_bot_reply(
    conversation_id: str, message_id: int, content: str, proposed_action: str | None
) -> None:
    with connect() as conn:
        conn.execute(
            "INSERT INTO messages (conversation_id, reply_to, sender, content, proposed_action) "
            "VALUES (%s, %s, 'bot', %s, %s) ON CONFLICT (reply_to) DO NOTHING",
            (conversation_id, message_id, content, proposed_action),
        )


def get_thread(conversation_id: str, limit: int = 20) -> str:
    with connect() as conn:
        rows = conn.execute(
            "SELECT sender, content FROM messages WHERE conversation_id = %s "
            "ORDER BY id DESC LIMIT %s",
            (conversation_id, limit),
        ).fetchall()
    return "\n".join(
        f"{row['sender'].title()}: {' '.join(row['content'].split())}" for row in reversed(rows)
    )


def update_conversation(
    conversation_id: str, status: str, section: str, proposed_action: str | None, reason: str
) -> None:
    """Save the decision, unless another message has already escalated the chat."""
    with connect() as conn:
        conn.execute(
            "UPDATE conversations SET status = %s, section = %s, proposed_action = %s, "
            "reason = %s, updated_at = now() WHERE id = %s AND status <> 'escalated'",
            (status, section, proposed_action, reason, conversation_id),
        )
