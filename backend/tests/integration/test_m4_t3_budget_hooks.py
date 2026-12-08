"""Integration tests for M4-T3: transaction create/update/delete budget alert hooks."""

from __future__ import annotations

from app import create_app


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


def test_transaction_hooks_trigger_deduped_80_and_100_budget_alerts(tmp_path):
    app = create_app(
        "testing",
        config_overrides={"DATABASE_PATH": str(tmp_path / "m4_t3_hooks.db")},
    )
    client = app.test_client()
    headers, cats = _setup_user(client, "Hook User", "hooks@example.com")
    groceries = next(c for c in cats if c["name"] == "Groceries")

    # Create 10,000.00 Groceries budget first (0% spent)
    budget_resp = client.post(
        "/api/v1/budgets",
        headers=headers,
        json={
            "name": "Groceries Monthly",
            "amount": "10000.00",
            "month": "2026-12",
            "category_id": groceries["id"],
            "alert_thresholds": [80, 100],
        },
    )
    assert budget_resp.status_code == 201
    assert (
        client.get("/api/v1/notifications", headers=headers).get_json()["data"][
            "items"
        ]
        == []
    )

    # Expense 1: 5,000.00 (50%) -> no alert yet
    tx1 = client.post(
        "/api/v1/expenses",
        headers=headers,
        json={
            "title": "Week 1 Groceries",
            "amount": "5000.00",
            "category_id": groceries["id"],
            "date": "2026-12-02",
            "payment_method": "upi",
        },
    )
    assert tx1.status_code == 201
    assert (
        client.get("/api/v1/notifications", headers=headers).get_json()["data"][
            "unread_count"
        ]
        == 0
    )

    # Expense 2: 3,500.00 (85%) -> triggers 80% alert once
    tx2 = client.post(
        "/api/v1/expenses",
        headers=headers,
        json={
            "title": "Week 2 Groceries",
            "amount": "3500.00",
            "category_id": groceries["id"],
            "date": "2026-12-08",
            "payment_method": "card",
        },
    )
    assert tx2.status_code == 201
    notifs = client.get("/api/v1/notifications", headers=headers).get_json()["data"][
        "items"
    ]
    assert len(notifs) == 1
    assert "80%" in notifs[0]["title"]

    # Update Expense 2 to 6,500.00 (total 11,500.00 = 115%) -> triggers 100% overrun alert, 80% still deduped
    tx2_id = tx2.get_json()["data"]["id"]
    upd = client.patch(
        f"/api/v1/transactions/{tx2_id}",
        headers=headers,
        json={"amount": "6500.00"},
    )
    assert upd.status_code == 200
    notifs_after = client.get("/api/v1/notifications", headers=headers).get_json()[
        "data"
    ]["items"]
    assert len(notifs_after) == 2
    assert any("Budget exceeded" in n["title"] for n in notifs_after)

    # Delete Expense 2 -> remaining returns to 5,000.00 (50%)
    assert (
        client.delete(f"/api/v1/transactions/{tx2_id}", headers=headers).status_code
        == 204
    )
    budget_id = budget_resp.get_json()["data"]["budget"]["id"]
    refreshed = client.get(f"/api/v1/budgets/{budget_id}", headers=headers).get_json()[
        "data"
    ]["budget"]
    assert refreshed["spent"] == "5000.00"
    assert refreshed["remaining"] == "5000.00"
