"""Integration tests for M4-T4: savings goals CRUD, contributions (TC-12), alerts, and IDOR."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app import create_app


def _register_and_login(client, full_name: str, email: str) -> dict[str, str]:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "ExampleStrongPass!29",
        },
    )
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "ExampleStrongPass!29"},
    ).get_json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_tc12_goal_contributions_over_target_cap_and_alerts(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "goals_tc12.db")},
    )
    client = app.test_client()

    assert client.get("/api/v1/savings-goals").status_code == 401

    headers_a = _register_and_login(client, "Goal User A", "goal_a@example.com")
    headers_b = _register_and_login(client, "Goal User B", "goal_b@example.com")

    soon_date = (datetime.now(timezone.utc).date() + timedelta(days=3)).isoformat()
    created = client.post(
        "/api/v1/savings-goals",
        headers=headers_a,
        json={
            "title": "Emergency Fund",
            "target_amount": "50000.00",
            "target_date": soon_date,
            "description": "6-month cash reserve",
        },
    )
    assert created.status_code == 201
    goal = created.get_json()["data"]["goal"]
    goal_id = goal["id"]
    assert goal["saved_amount"] == "0.00"
    assert goal["progress"] == 0.0

    # Goal due within 7 days creates a deduplicated goal_due notification
    notifs_due = client.get("/api/v1/notifications", headers=headers_a).get_json()[
        "data"
    ]["items"]
    assert any(n["type"] == "goal_due" for n in notifs_due)

    # TC-12: Deposit 12,500.00 against 50,000.00 target -> progress 25%, remaining 37,500.00
    dep1 = client.post(
        f"/api/v1/savings-goals/{goal_id}/contributions",
        headers=headers_a,
        json={"amount": "12500.00", "note": "December bonus"},
    )
    assert dep1.status_code == 200
    g1 = dep1.get_json()["data"]["goal"]
    assert g1["saved_amount"] == "12500.00"
    assert g1["remaining"] == "37500.00"
    assert g1["progress"] == 25.0

    # Withdrawal exceeding saved balance -> 422
    bad_wd = client.post(
        f"/api/v1/savings-goals/{goal_id}/contributions",
        headers=headers_a,
        json={"amount": "20000.00", "type": "withdrawal"},
    )
    assert bad_wd.status_code == 422

    # Valid withdrawal of 2,500.00 -> saved 10,000.00
    wd = client.post(
        f"/api/v1/savings-goals/{goal_id}/contributions",
        headers=headers_a,
        json={"amount": "2500.00", "type": "withdrawal", "note": "Minor repair"},
    )
    assert wd.status_code == 200
    assert wd.get_json()["data"]["goal"]["saved_amount"] == "10000.00"

    # Over-target deposit 45,000.00 -> total saved 55,000.00, progress capped at 100%, status completed
    dep2 = client.post(
        f"/api/v1/savings-goals/{goal_id}/contributions",
        headers=headers_a,
        json={"amount": "45000.00", "type": "deposit"},
    )
    assert dep2.status_code == 200
    g2 = dep2.get_json()["data"]["goal"]
    assert g2["saved_amount"] == "55000.00"
    assert g2["remaining"] == "0.00"
    assert g2["over_target"] == "5000.00"
    assert g2["progress"] == 100.0
    assert g2["status"] == "completed"

    notifs_done = client.get("/api/v1/notifications", headers=headers_a).get_json()[
        "data"
    ]["items"]
    assert sum(1 for n in notifs_done if n["type"] == "goal_completed") == 1

    # Detail endpoint returns contributions audit list
    detail = client.get(f"/api/v1/savings-goals/{goal_id}", headers=headers_a)
    assert detail.status_code == 200
    assert len(detail.get_json()["data"]["contributions"]) == 3

    # Cross-user IDOR -> 404
    assert (
        client.get(f"/api/v1/savings-goals/{goal_id}", headers=headers_b).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/v1/savings-goals/{goal_id}/contributions",
            headers=headers_b,
            json={"amount": "100.00"},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/savings-goals/{goal_id}", headers=headers_b
        ).status_code
        == 404
    )

    # Owner delete -> 204
    assert (
        client.delete(
            f"/api/v1/savings-goals/{goal_id}", headers=headers_a
        ).status_code
        == 204
    )
    assert (
        client.get(f"/api/v1/savings-goals/{goal_id}", headers=headers_a).status_code
        == 404
    )
