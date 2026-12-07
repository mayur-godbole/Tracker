"""Integration tests for M3-T1: dashboard summary, trends, and category breakdown."""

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


def test_dashboard_empty_state_and_auth_required(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "dash_empty.db")}
    )
    client = app.test_client()

    assert client.get("/api/v1/dashboard/summary").status_code == 401

    headers, _ = _setup_user(client, "User Empty", "empty@example.com")
    resp = client.get(
        "/api/v1/dashboard/summary?start_date=2026-12-01&end_date=2026-12-31",
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.get_json()["data"]
    assert data["income"] == "0.00"
    assert data["expenses"] == "0.00"
    assert data["net_savings"] == "0.00"
    assert data["savings_rate"] is None
    assert data["recent_transactions"] == []


def test_dashboard_reconciliation_trends_breakdown_and_isolation(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "dash_rec.db")}
    )
    client = app.test_client()

    headers_a, cats_a = _setup_user(client, "User A", "dash_a@example.com")
    headers_b, cats_b = _setup_user(client, "User B", "dash_b@example.com")

    inc_a = next(c for c in cats_a if c["type"] == "income")
    exp_a1 = next(c for c in cats_a if c["name"] == "Groceries")
    exp_a2 = next(c for c in cats_a if c["name"] == "Dining")
    inc_b = next(c for c in cats_b if c["type"] == "income")

    # Previous period (Nov 2026) for User A
    client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "title": "Nov Salary",
            "amount": "50000.00",
            "type": "income",
            "category_id": inc_a["id"],
            "date": "2026-11-15",
            "payment_method": "bank_transfer",
        },
    )
    # Current period (Dec 2026) for User A
    for payload in (
        {
            "title": "Dec Salary",
            "amount": "65000.00",
            "type": "income",
            "category_id": inc_a["id"],
            "date": "2026-12-01",
            "payment_method": "bank_transfer",
        },
        {
            "title": "Big Groceries",
            "amount": "12000.00",
            "type": "expense",
            "category_id": exp_a1["id"],
            "date": "2026-12-03",
            "payment_method": "upi",
        },
        {
            "title": "Team Dinner",
            "amount": "6250.00",
            "type": "expense",
            "category_id": exp_a2["id"],
            "date": "2026-12-03",
            "payment_method": "card",
        },
    ):
        assert (
            client.post(
                "/api/v1/transactions", headers=headers_a, json=payload
            ).status_code
            == 201
        )

    # User B transaction in same month (must NOT leak into User A dashboard)
    client.post(
        "/api/v1/transactions",
        headers=headers_b,
        json={
            "title": "User B Bonus",
            "amount": "99999.00",
            "type": "income",
            "category_id": inc_b["id"],
            "date": "2026-12-05",
            "payment_method": "bank_transfer",
        },
    )

    summary_resp = client.get(
        "/api/v1/dashboard/summary?start_date=2026-12-01&end_date=2026-12-31",
        headers=headers_a,
    )
    assert summary_resp.status_code == 200
    summary = summary_resp.get_json()["data"]
    assert summary["income"] == "65000.00"
    assert summary["expenses"] == "18250.00"
    assert summary["net_savings"] == "46750.00"
    assert summary["savings_rate"] == 71.92
    assert summary["transaction_count"] == 3
    assert summary["comparison"]["previous_income"] == "50000.00"
    assert summary["comparison"]["income_change_pct"] == 30.0
    assert len(summary["recent_transactions"]) == 4

    # Monthly trends across Nov-Dec 2026
    trends_resp = client.get(
        "/api/v1/dashboard/trends?start_date=2026-11-01&end_date=2026-12-31&period=monthly",
        headers=headers_a,
    )
    assert trends_resp.status_code == 200
    trend_items = trends_resp.get_json()["data"]["items"]
    assert [t["label"] for t in trend_items] == ["2026-11", "2026-12"]
    assert trend_items[1]["income"] == "65000.00"
    assert trend_items[1]["expenses"] == "18250.00"

    # Category breakdown for Dec 2026 expenses
    bd_resp = client.get(
        "/api/v1/dashboard/category-breakdown?start_date=2026-12-01&end_date=2026-12-31&type=expense",
        headers=headers_a,
    )
    assert bd_resp.status_code == 200
    bd = bd_resp.get_json()["data"]
    assert bd["total"] == "18250.00"
    assert bd["items"][0]["name"] == "Groceries"
    assert bd["items"][0]["total"] == "12000.00"
    assert bd["items"][1]["name"] == "Dining"

    # Invalid date range -> 422
    assert (
        client.get(
            "/api/v1/dashboard/summary?start_date=2026-12-31&end_date=2026-12-01",
            headers=headers_a,
        ).status_code
        == 422
    )


def test_dashboard_negative_net_savings(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "dash_neg.db")}
    )
    client = app.test_client()
    headers, cats = _setup_user(client, "Neg User", "neg@example.com")
    exp_cat = next(c for c in cats if c["type"] == "expense")

    client.post(
        "/api/v1/expenses",
        headers=headers,
        json={
            "title": "Emergency repair",
            "amount": "1500.00",
            "category_id": exp_cat["id"],
            "date": "2026-12-04",
            "payment_method": "card",
        },
    )

    data = client.get(
        "/api/v1/dashboard/summary?start_date=2026-12-01&end_date=2026-12-31",
        headers=headers,
    ).get_json()["data"]
    assert data["net_savings"] == "-1500.00"
    assert data["savings_rate"] is None
