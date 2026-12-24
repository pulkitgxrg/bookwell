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


def list_clinics() -> list[dict]:
    with connect() as conn:
        return conn.execute("SELECT slug, name FROM clinics ORDER BY name").fetchall()


def find_conversation(clinic_id: str, session_id: str) -> dict | None:
    with connect() as conn:
        return conn.execute(
            "SELECT id, status FROM conversations WHERE clinic_id = %s AND session_id = %s",
            (clinic_id, session_id),
        ).fetchone()


def list_messages(conversation_id: str) -> list[dict]:
    with connect() as conn:
        return conn.execute(
            "SELECT id, client_message_id, sender, content, proposed_action, created_at "
            "FROM messages WHERE conversation_id = %s ORDER BY id",
            (conversation_id,),
        ).fetchall()


def list_conversations(clinic_slug: str | None, status: str | None, limit: int = 200) -> list[dict]:
    """Escalated conversations first, then the most recently active."""
    with connect() as conn:
        return conn.execute(
            "SELECT c.id, k.slug AS clinic_slug, k.name AS clinic_name, c.status, c.section, "
            "c.updated_at, m.sender AS last_sender, left(m.content, 160) AS last_message "
            "FROM conversations c "
            "JOIN clinics k ON k.id = c.clinic_id "
            "LEFT JOIN LATERAL ("
            "SELECT sender, content FROM messages WHERE conversation_id = c.id "
            "ORDER BY id DESC LIMIT 1"
            ") m ON true "
            "WHERE (%s::text IS NULL OR k.slug = %s) AND (%s::text IS NULL OR c.status = %s) "
            "ORDER BY (c.status = 'escalated') DESC, c.updated_at DESC LIMIT %s",
            (clinic_slug, clinic_slug, status, status, limit),
        ).fetchall()


def get_conversation(conversation_id: str) -> dict | None:
    with connect() as conn:
        return conn.execute(
            "SELECT c.id, k.slug AS clinic_slug, k.name AS clinic_name, c.status, c.section, "
            "c.reason, c.proposed_action, c.updated_at "
            "FROM conversations c JOIN clinics k ON k.id = c.clinic_id WHERE c.id = %s",
            (conversation_id,),
        ).fetchone()


def save_staff_reply(conversation_id: str, content: str) -> dict | None:
    """Add a staff message. Returns None unless the conversation is escalated."""
    with connect() as conn:
        return conn.execute(
            "WITH escalated AS ("
            "UPDATE conversations SET updated_at = now() "
            "WHERE id = %s AND status = 'escalated' RETURNING id"
            ") "
            "INSERT INTO messages (conversation_id, sender, content) "
            "SELECT id, 'staff', %s FROM escalated "
            "RETURNING id, client_message_id, sender, content, proposed_action, created_at",
            (conversation_id, content),
        ).fetchone()


def resolve_conversation(conversation_id: str) -> bool:
    """Hand an escalated conversation back to the bot."""
    with connect() as conn:
        cursor = conn.execute(
            "UPDATE conversations SET status = 'answered', updated_at = now() "
            "WHERE id = %s AND status = 'escalated'",
            (conversation_id,),
        )
        return cursor.rowcount > 0


def list_entries(clinic_id: str) -> list[dict]:
    with connect() as conn:
        return conn.execute(
            "SELECT id, section, title, content, updated_at FROM knowledge_base "
            "WHERE clinic_id = %s ORDER BY section, id",
            (clinic_id,),
        ).fetchall()


def create_entry(clinic_id: str, section: str, title: str, content: str) -> dict:
    with connect() as conn:
        return conn.execute(
            "INSERT INTO knowledge_base (clinic_id, section, title, content) "
            "VALUES (%s, %s, %s, %s) RETURNING id, section, title, content, updated_at",
            (clinic_id, section, title, content),
        ).fetchone()


def update_entry(entry_id: int, title: str, content: str) -> dict | None:
    with connect() as conn:
        return conn.execute(
            "UPDATE knowledge_base SET title = %s, content = %s, updated_at = now() "
            "WHERE id = %s RETURNING id, section, title, content, updated_at",
            (title, content, entry_id),
        ).fetchone()
