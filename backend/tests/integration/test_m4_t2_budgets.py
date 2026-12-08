"""Integration tests for M4-T2: monthly budgets CRUD, TC-10, TC-11, 409, and IDOR."""

from __future__ import annotations

from app import create_app
from app.services import budget_service


def _setup_user(client, full_name: str, email: str):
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
    headers = {"Authorization": f"Bearer {token}"}
    cats = client.get("/api/v1/categories", headers=headers).get_json()["data"][
        "items"
    ]
    return headers, cats


def test_tc10_budget_utilisation_80_pct_and_deduped_alert(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "budgets_tc10.db")},
    )
    client = app.test_client()

    assert client.get("/api/v1/budgets").status_code == 401

    headers, cats = _setup_user(client, "Budget User", "budget_tc10@example.com")
    groceries = next(c for c in cats if c["name"] == "Groceries")
    salary = next(c for c in cats if c["type"] == "income")

    # Income category cannot be used for an expense budget -> 422
    bad_cat = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={
            "name": "Bad Income Budget",
            "amount": "5000.00",
            "month": "2026-12",
            "category_id": salary["id"],
        },
    )
    assert bad_cat.status_code == 422

    # Record 8,000.00 expense in Groceries for Dec 2026
    assert (
        client.post(
            "/api/v1/expenses",
            headers=headers,
            json={
                "title": "Monthly Groceries",
                "amount": "8000.00",
                "category_id": groceries["id"],
                "date": "2026-12-05",
                "payment_method": "upi",
            },
        ).status_code
        == 201
    )

    # TC-10: Budget 10,000.00 -> spent 8,000.00, remaining 2,000.00, utilisation 80%
    created = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={
            "name": "Groceries Cap",
            "amount": "10000.00",
            "month": "2026-12",
            "category_id": groceries["id"],
            "alert_thresholds": [80, 100],
        },
    )
    assert created.status_code == 201
    budget = created.get_json()["data"]["budget"]
    assert budget["spent"] == "8000.00"
    assert budget["remaining"] == "2000.00"
    assert budget["utilisation"] == 80.0
    assert budget["is_over_budget"] is False
    assert budget["status"] == "warning"

    # Re-evaluating thresholds for the same month must NOT create duplicate 80% alerts
    with app.app_context():
        user_id = client.get("/api/v1/auth/me", headers=headers).get_json()["data"][
            "user"
        ]["id"]
        second_pass = budget_service.evaluate_budgets_for_transaction(
            user_id, "2026-12-06", category_id=groceries["id"]
        )
        assert second_pass == []

    notifs = client.get("/api/v1/notifications", headers=headers).get_json()["data"][
        "items"
    ]
    assert len(notifs) == 1
    assert "80%" in notifs[0]["title"]


def test_tc11_overrun_duplicate_conflict_archive_and_idor(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "budgets_tc11.db")},
    )
    client = app.test_client()

    headers_a, cats_a = _setup_user(client, "User A", "budget_a@example.com")
    headers_b, _ = _setup_user(client, "User B", "budget_b@example.com")
    dining_a = next(c for c in cats_a if c["name"] == "Dining")

    # TC-11: Spend 11,500.00 against 10,000.00 overall budget
    assert (
        client.post(
            "/api/v1/expenses",
            headers=headers_a,
            json={
                "title": "Holiday Dinner",
                "amount": "11500.00",
                "category_id": dining_a["id"],
                "date": "2026-12-10",
                "payment_method": "card",
            },
        ).status_code
        == 201
    )

    overall_resp = client.post(
        "/api/v1/budgets",
        headers=headers_a,
        json={
            "name": "December Overall",
            "amount": "10000.00",
            "month": "2026-12",
        },
    )
    assert overall_resp.status_code == 201
    overall = overall_resp.get_json()["data"]["budget"]
    assert overall["spent"] == "11500.00"
    assert overall["remaining"] == "-1500.00"
    assert overall["utilisation"] == 115.0
    assert overall["is_over_budget"] is True
    assert overall["status"] == "over_budget"

    # Duplicate active overall budget in same month -> 409
    dup = client.post(
        "/api/v1/budgets",
        headers=headers_a,
        json={
            "name": "Duplicate Overall",
            "amount": "12000.00",
            "month": "2026-12",
        },
    )
    assert dup.status_code == 409

    # Cross-user IDOR on get/patch/delete -> 404
    assert (
        client.get(f"/api/v1/budgets/{overall['id']}", headers=headers_b).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/budgets/{overall['id']}",
            headers=headers_b,
            json={"name": "Hijack"},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/budgets/{overall['id']}", headers=headers_b
        ).status_code
        == 404
    )

    # Archive User A's budget -> allows creating a fresh active overall budget for 2026-12
    arch = client.patch(
        f"/api/v1/budgets/{overall['id']}",
        headers=headers_a,
        json={"is_archived": True},
    )
    assert arch.status_code == 200
    assert arch.get_json()["data"]["budget"]["is_archived"] is True

    replacement = client.post(
        "/api/v1/budgets",
        headers=headers_a,
        json={
            "name": "December Overall Revised",
            "amount": "15000.00",
            "month": "2026-12",
        },
    )
    assert replacement.status_code == 201

    # Delete replacement budget -> 204
    rep_id = replacement.get_json()["data"]["budget"]["id"]
    assert (
        client.delete(f"/api/v1/budgets/{rep_id}", headers=headers_a).status_code
        == 204
    )
    assert (
        client.get(f"/api/v1/budgets/{rep_id}", headers=headers_a).status_code == 404
    )
