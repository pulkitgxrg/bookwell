from uuid import uuid4

import pytest

from tests.test_chat import history, send

ADMIN_ROUTES = [
    ("POST", "/api/admin/logout"),
    ("GET", "/api/admin/me"),
    ("GET", "/api/admin/conversations"),
    ("GET", f"/api/admin/conversations/{uuid4()}"),
    ("POST", f"/api/admin/conversations/{uuid4()}/messages"),
    ("POST", f"/api/admin/conversations/{uuid4()}/resolve"),
    ("GET", "/api/admin/knowledge-base?clinic=clinic-a"),
    ("GET", "/api/admin/knowledge-base/sections"),
    ("POST", "/api/admin/knowledge-base"),
    ("PUT", "/api/admin/knowledge-base/1"),
]


def login(client, username="admin", password="test-password"):
    return client.post("/api/admin/login", json={"username": username, "password": password})


@pytest.mark.parametrize("method, path", ADMIN_ROUTES)
def test_admin_routes_need_login(browser, method, path):
    body = {"text": "hi", "title": "a", "content": "b"} if method != "GET" else None
    assert browser().request(method, path, json=body).status_code == 401


def test_every_admin_route_is_covered_above(browser):
    paths = browser().get("/openapi.json").json()["paths"]
    found = sum(len(ops) for path, ops in paths.items() if path.startswith("/api/admin"))
    assert found == len(ADMIN_ROUTES) + 1  # plus login


def test_login_cookie_and_logout(browser):
    client = browser()
    cookie = login(client).headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie and "max-age=28800" in cookie
    assert "test-password" not in cookie
    assert client.get("/api/admin/me").json() == {"username": "admin"}

    client.post("/api/admin/logout")
    assert client.get("/api/admin/me").status_code == 401


def test_secure_cookie_setting(browser, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "cookie_secure", True)
    assert "secure" in login(browser()).headers["set-cookie"].lower()
    assert "secure" in browser().get("/api/chat/clinic-a/messages").headers["set-cookie"].lower()


@pytest.mark.parametrize("name", ["dashboard_username", "dashboard_password", "session_secret"])
def test_login_refused_when_a_setting_is_empty(browser, staff, monkeypatch, name):
    from app.config import settings

    monkeypatch.setattr(settings, name, "")
    assert login(browser()).status_code == 503
    assert login(browser(), "", "").status_code == 503
    assert staff.get("/api/admin/me").status_code == 401


def test_forged_and_expired_cookies(browser):
    from app import auth

    for token in ("x", "9999999999.", "9999999999.abc", ".", "é.é"):
        headers = {"cookie": f"admin_session={token}".encode()}
        assert browser().get("/api/admin/me", headers=headers).status_code == 401

    token = f"1000000000.{auth._sign('1000000000')}"
    headers = {"cookie": f"admin_session={token}"}
    assert browser().get("/api/admin/me", headers=headers).status_code == 401


def test_repeated_failed_logins_are_blocked(browser):
    client = browser()
    assert [login(client, password="wrong").status_code for _ in range(6)] == [401] * 5 + [429]
    assert login(client).status_code == 429


def test_staff_reply_then_resolve(browser, staff):
    patient = browser()
    send(patient, "I want a human")
    conversation = staff.get("/api/admin/conversations").json()[0]
    url = f"/api/admin/conversations/{conversation['id']}"

    detail = staff.get(url).json()
    assert detail["status"] == "escalated"
    assert detail["proposed_action"] == "cancel-booking"
    assert detail["reason"].startswith("[Test reason]")

    send(patient, "are you there?")
    assert staff.post(f"{url}/messages", json={"text": "Hello from staff"}).status_code == 201
    chat = history(patient)
    assert [m["sender"] for m in chat["messages"]] == ["patient", "bot", "patient", "staff"]
    assert chat["messages"][-1]["content"] == "Hello from staff"

    assert staff.post(f"{url}/resolve").status_code == 204
    assert staff.post(f"{url}/resolve").status_code == 409
    assert staff.post(f"{url}/messages", json={"text": "too late"}).status_code == 409

    send(patient, "thanks")
    chat = history(patient)
    assert chat["status"] == "answered"
    assert chat["messages"][-1]["sender"] == "bot"


def test_unknown_conversation(staff):
    url = f"/api/admin/conversations/{uuid4()}"
    assert staff.get(url).status_code == 404
    assert staff.post(f"{url}/resolve").status_code == 404
    assert staff.post(f"{url}/messages", json={"text": "hi"}).status_code == 404


def test_conversation_filters_and_order(browser, staff):
    send(browser(), "I want a human", slug="clinic-a")
    send(browser(), "hello", slug="clinic-a")
    send(browser(), "hello", slug="clinic-b")

    def listed(**params):
        rows = staff.get("/api/admin/conversations", params=params).json()
        return [(row["clinic_slug"], row["status"]) for row in rows]

    a, b = ("clinic-a", "answered"), ("clinic-b", "answered")
    assert listed() == [("clinic-a", "escalated"), b, a]
    assert listed(clinic="clinic-b") == [b]
    assert listed(clinic="clinic-a", status="answered") == [a]
    assert staff.get("/api/admin/conversations?status=nope").status_code == 422


def test_edit_knowledge_base(staff):
    url = "/api/admin/knowledge-base"
    first, second = staff.get(url, params={"clinic": "clinic-a"}).json()
    assert staff.get(url, params={"clinic": "clinic-b"}).json() == []
    assert staff.get(url, params={"clinic": "nope"}).status_code == 404

    saved = staff.put(f"{url}/{first['id']}", json={"title": "New", "content": "Changed"})
    assert saved.json()["content"] == "Changed"
    assert staff.get(url, params={"clinic": "clinic-a"}).json()[0]["title"] == "New"

    clash = {"title": "New", "content": "x"}
    assert staff.put(f"{url}/{second['id']}", json=clash).status_code == 409
    assert staff.put(f"{url}/{first['id']}", json={"title": " ", "content": "x"}).status_code == 422
    assert staff.put(f"{url}/0", json=clash).status_code == 404


def test_add_knowledge_base_entry(staff):
    from app import db

    url = "/api/admin/knowledge-base"
    entry = {"clinic": "clinic-b", "section": "reports", "title": " New ", "content": "Placeholder"}
    assert "reports" in staff.get(f"{url}/sections").json()

    created = staff.post(url, json=entry)
    assert created.status_code == 201
    assert created.json()["title"] == "New"
    assert staff.get(url, params={"clinic": "clinic-b"}).json() == [created.json()]
    assert len(staff.get(url, params={"clinic": "clinic-a"}).json()) == 2

    # The bot can find it.
    clinic_id = str(db.get_clinic("clinic-b")["id"])
    assert db.list_sections(clinic_id) == ["reports"]
    assert db.get_section(clinic_id, "reports")[0]["content"] == "Placeholder"

    assert staff.post(url, json=entry).status_code == 409
    assert staff.post(url, json={**entry, "clinic": "nope"}).status_code == 404
    assert staff.post(url, json={**entry, "section": "other"}).status_code == 422
    assert staff.post(url, json={**entry, "content": " "}).status_code == 422
