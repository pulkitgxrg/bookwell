from uuid import uuid4


def send(client, text, slug="clinic-a", message_id=None):
    return client.post(
        f"/api/chat/{slug}", json={"message_id": str(message_id or uuid4()), "text": text}
    )


def history(client, slug="clinic-a"):
    return client.get(f"/api/chat/{slug}/messages").json()


def test_clinics_only_show_slug_and_name(browser):
    assert browser().get("/api/clinics").json() == [
        {"slug": "clinic-a", "name": "Clinic A"},
        {"slug": "clinic-b", "name": "Clinic B"},
    ]


def test_unknown_clinic(browser):
    assert send(browser(), "hello", slug="nope").status_code == 404
    assert browser().get("/api/chat/nope/messages").status_code == 404


def test_reply_and_history(browser):
    patient = browser()
    assert history(patient) == {"status": "open", "messages": []}
    assert send(patient, "hello").status_code == 200

    chat = history(patient)
    assert chat["status"] == "answered"
    assert [m["sender"] for m in chat["messages"]] == ["patient", "bot"]


def test_one_session_cannot_read_another(browser):
    first, second = browser(), browser()
    send(first, "my private message")

    assert history(second)["messages"] == []
    send(second, "hello")
    assert "private" not in str(history(second))
    # The same browser has a separate chat with each clinic.
    assert history(first, "clinic-b")["messages"] == []


def test_a_conversation_id_from_the_patient_is_ignored(browser, staff):
    send(browser(), "my private message")
    conversation_id = staff.get("/api/admin/conversations").json()[0]["id"]

    other = browser()
    response = other.get(
        "/api/chat/clinic-a/messages",
        params={"conversation_id": conversation_id, "session_id": conversation_id},
    )
    assert response.json()["messages"] == []


def test_escalation_hides_reason_and_action_from_patient(browser):
    patient = browser()
    reply = send(patient, "I want a human")
    chat = history(patient)

    assert chat["status"] == "escalated"
    assert set(chat) == {"status", "messages"}
    for text in (reply.text, str(chat)):
        assert "cancel-booking" not in text
        assert "Test reason" not in text


def test_error_then_retry_keeps_one_message_and_one_chat(browser, staff):
    patient, message_id = browser(), uuid4()
    history(patient)  # the page loads the history first
    assert send(patient, "error please", message_id=message_id).status_code == 503
    assert send(patient, "error please", message_id=message_id).status_code == 200
    assert send(patient, "error please", message_id=message_id).status_code == 200

    assert [m["sender"] for m in history(patient)["messages"]] == ["patient", "bot"]
    assert len(staff.get("/api/admin/conversations").json()) == 1


def test_message_length(browser):
    assert send(browser(), "").status_code == 422
    assert send(browser(), "x" * 1001).status_code == 422
    assert send(browser(), "x" * 1000).status_code == 200


def test_rate_limit_is_per_session(browser):
    patient = browser()
    history(patient)
    assert [send(patient, "hi").status_code for _ in range(11)] == [200] * 10 + [429]
    assert send(browser(), "hi").status_code == 200
