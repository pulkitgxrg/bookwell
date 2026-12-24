"""Runs the tests on a temporary local Postgres that is deleted afterwards.

The settings are replaced before the app is imported, so the tests can't reach the
database in .env or call Gemini. The canned_decisions fixture stands in for the AI.
"""

import os
import shutil
import socket
import subprocess
import tempfile
from pathlib import Path

import psycopg
import pytest

ROOT = Path(__file__).resolve().parent.parent


def _pg_bin() -> Path:
    """The folder with initdb and pg_ctl. Set PG_BIN if it isn't on your PATH."""
    if folder := os.environ.get("PG_BIN"):
        return Path(folder)
    if found := shutil.which("initdb"):
        return Path(found).parent
    raise pytest.UsageError("The tests need a local Postgres (initdb, pg_ctl). Set PG_BIN to its bin folder.")


def _free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def pytest_configure(config: pytest.Config) -> None:
    pg_bin = _pg_bin()
    folder = Path(tempfile.mkdtemp(prefix="bookwell-tests-"))
    data, port = folder / "data", _free_port()
    config.add_cleanup(lambda: shutil.rmtree(folder, ignore_errors=True))
    subprocess.run(
        [pg_bin / "initdb", "-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8"],
        check=True, stdout=subprocess.DEVNULL,
    )
    options = f"-p {port} -c listen_addresses=127.0.0.1 -c unix_socket_directories=''"
    subprocess.run(
        [pg_bin / "pg_ctl", "-D", data, "-o", options, "-l", folder / "log", "-w", "start"],
        check=True, stdout=subprocess.DEVNULL,
    )
    config.add_cleanup(
        lambda: subprocess.run(
            [pg_bin / "pg_ctl", "-D", data, "-m", "immediate", "stop"], stdout=subprocess.DEVNULL
        )
    )

    url = f"postgresql://postgres@127.0.0.1:{port}/postgres"
    os.environ.update(
        DATABASE_URL=url,
        DASHBOARD_USERNAME="admin",
        DASHBOARD_PASSWORD="test-password",
        SESSION_SECRET="test-secret",
        COOKIE_SECURE="false",
        CLASSIFIER_MODEL="test",
        AGENT_MODEL="test",
    )
    with psycopg.connect(url) as conn:
        conn.execute((ROOT / "app" / "schema.sql").read_text())


@pytest.fixture(scope="session", autouse=True)
def close_pool():
    yield
    from app import db

    db.close()


@pytest.fixture(autouse=True)
def fresh_data():
    from app import auth, db, main

    with db.connect() as conn:
        conn.execute("TRUNCATE clinics CASCADE")
        conn.execute(
            "INSERT INTO clinics (slug, name) VALUES ('clinic-a', 'Clinic A'), ('clinic-b', 'Clinic B')"
        )
        conn.execute(
            "INSERT INTO knowledge_base (clinic_id, section, title, content) "
            "SELECT id, 'reports', title, 'Placeholder' "
            "FROM clinics, (VALUES ('First'), ('Second')) t(title) WHERE slug = 'clinic-a'"
        )
    auth._login_attempts.reset("login")
    main._chat_limit._events.clear()


@pytest.fixture(autouse=True)
def canned_decisions(monkeypatch):
    """Replace the AI. The latest patient message decides the result."""
    from app import chat
    from app.ai.schemas import Decision

    failed = set()

    def decide(thread, clinic, has_attachments=False):
        text = [line for line in thread.splitlines() if line.startswith("Patient: ")][-1]
        if "error" in text and thread not in failed:
            failed.add(thread)
            raise RuntimeError("Canned error")
        if "human" in text:
            return Decision(
                action="escalate",
                section="other",
                reply="A staff member will reply here.",
                reason="[Test reason] The patient asked for a person",
                proposed_action="cancel-booking",
            )
        return Decision(
            action="reply", section="other", reply="Canned answer", reason="[Test reason] Canned"
        )

    monkeypatch.setattr(chat, "decide", decide)


@pytest.fixture
def browser():
    """Makes separate browsers, each with its own cookies."""
    from fastapi.testclient import TestClient

    from app.main import app

    return lambda: TestClient(app)


@pytest.fixture
def staff(browser):
    client = browser()
    login = client.post("/api/admin/login", json={"username": "admin", "password": "test-password"})
    assert login.status_code == 204
    return client
