"""Integration tests for M4-T1: notifications listing, deduplication, IDOR, and mark-read."""

from __future__ import annotations

from app import create_app
from app.services import notification_service


def _register_and_login(client, full_name: str, email: str) -> tuple[dict[str, str], int]:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "ExampleStrongPass!29",
        },
    ).get_json()["data"]["user"]
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "ExampleStrongPass!29"},
    ).get_json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}, reg["id"]


def test_notifications_auth_and_validation(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "notif_auth.db")},
    )
    client = app.test_client()

    assert client.get("/api/v1/notifications").status_code == 401
    assert client.patch("/api/v1/notifications/1/read").status_code == 401
    assert client.post("/api/v1/notifications/read-all").status_code == 401

    headers, _ = _register_and_login(client, "Notif User", "notif_val@example.com")
    assert (
        client.get(
            "/api/v1/notifications?unread_only=maybe", headers=headers
        ).status_code
        == 400
    )
    assert (
        client.get(
            "/api/v1/notifications?page_size=200", headers=headers
        ).status_code
        == 400
    )
    assert client.patch("/api/v1/notifications/abc/read", headers=headers).status_code == 404


def test_notifications_dedup_unread_filter_idempotent_read_and_idor(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "notif_flow.db")},
    )
    client = app.test_client()

    headers_a, user_a_id = _register_and_login(client, "User A", "notif_a@example.com")
    headers_b, user_b_id = _register_and_login(client, "User B", "notif_b@example.com")

    with app.app_context():
        n1 = notification_service.create_system_notification(
            user_a_id,
            notif_type="budget_threshold",
            title="Groceries at 80%",
            message="You have used 80% of your Groceries budget.",
            related_table="budgets",
            related_id=10,
            dedup_key="budget:10:2026-12:80",
        )
        # Duplicate dedup_key for same owner must be ignored cleanly
        dup = notification_service.create_system_notification(
            user_a_id,
            notif_type="budget_threshold",
            title="Groceries at 80%",
            message="Duplicate alert should not insert.",
            related_table="budgets",
            related_id=10,
            dedup_key="budget:10:2026-12:80",
        )
        n2 = notification_service.create_system_notification(
            user_a_id,
            notif_type="goal_completed",
            title="Emergency Fund reached!",
            message="Target saved amount achieved.",
            related_table="savings_goals",
            related_id=3,
            dedup_key="goal:3:completed",
        )
        nb = notification_service.create_system_notification(
            user_b_id,
            notif_type="budget_threshold",
            title="User B alert",
            message="Private to User B.",
            related_table="budgets",
            related_id=99,
            dedup_key="budget:99:2026-12:80",
        )
        assert n1 is not None
        assert dup is None
        assert n2 is not None
        assert nb is not None

    # User A lists all -> 2 notifications, 2 unread
    list_resp = client.get("/api/v1/notifications", headers=headers_a)
    assert list_resp.status_code == 200
    body = list_resp.get_json()
    assert len(body["data"]["items"]) == 2
    assert body["data"]["unread_count"] == 2
    assert body["meta"]["pagination"]["total_items"] == 2

    # User B cannot mark User A's notification as read -> 404
    assert (
        client.patch(
            f"/api/v1/notifications/{n1['id']}/read", headers=headers_b
        ).status_code
        == 404
    )

    # User A marks n1 read twice (idempotent 200)
    first_read = client.patch(
        f"/api/v1/notifications/{n1['id']}/read", headers=headers_a
    )
    assert first_read.status_code == 200
    assert first_read.get_json()["data"]["notification"]["is_read"] is True

    second_read = client.patch(
        f"/api/v1/notifications/{n1['id']}/read", headers=headers_a
    )
    assert second_read.status_code == 200
    assert second_read.get_json()["data"]["notification"]["is_read"] is True

    # Filter unread_only=true -> only n2 remains unread
    unread_resp = client.get(
        "/api/v1/notifications?unread_only=true", headers=headers_a
    ).get_json()
    assert len(unread_resp["data"]["items"]) == 1
    assert unread_resp["data"]["items"][0]["id"] == n2["id"]
    assert unread_resp["data"]["unread_count"] == 1

    # User A read-all updates only User A's remaining 1 unread notification
    read_all = client.post("/api/v1/notifications/read-all", headers=headers_a)
    assert read_all.status_code == 200
    assert read_all.get_json()["data"]["updated_count"] == 1

    # User B's notification is still unread
    b_list = client.get(
        "/api/v1/notifications?unread_only=true", headers=headers_b
    ).get_json()
    assert b_list["data"]["unread_count"] == 1
