"""Integration tests for M2-T8: transactions, income, expenses, IDOR, and filters."""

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
    income_cat = next(c for c in cats if c["type"] == "income")
    expense_cat = next(c for c in cats if c["type"] == "expense")
    return headers, income_cat, expense_cat


def test_tc05_tc06_tc07_transactions_crud_type_mismatch_and_idor(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "tx.db")}
    )
    client = app.test_client()

    headers_a, inc_a, exp_a = _setup_user(client, "User A", "tx_a@example.com")
    headers_b, _inc_b, exp_b = _setup_user(client, "User B", "tx_b@example.com")

    # TC-05: Create valid expense
    create_resp = client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "title": "Weekly groceries",
            "amount": "2450.00",
            "type": "expense",
            "category_id": exp_a["id"],
            "date": "2026-12-03",
            "payment_method": "upi",
            "description": "100% fresh vegetables",
        },
    )
    assert create_resp.status_code == 201
    tx_a = create_resp.get_json()["data"]
    assert tx_a["amount"] == "2450.00"
    assert tx_a["amount_minor"] == 245000
    assert tx_a["category"]["id"] == exp_a["id"]

    # TC-06: Income category used for expense -> 422
    mismatch = client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "title": "Bad type",
            "amount": "100.00",
            "type": "expense",
            "category_id": inc_a["id"],
            "date": "2026-12-03",
            "payment_method": "cash",
        },
    )
    assert mismatch.status_code == 422

    # Cross-user category reference -> 404
    cross_cat = client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "title": "Steal cat",
            "amount": "100.00",
            "type": "expense",
            "category_id": exp_b["id"],
            "date": "2026-12-03",
            "payment_method": "cash",
        },
    )
    assert cross_cat.status_code == 404

    # TC-07: Cross-user IDOR on GET / PATCH / DELETE -> 404
    assert (
        client.get(f"/api/v1/transactions/{tx_a['id']}", headers=headers_b).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/transactions/{tx_a['id']}",
            headers=headers_b,
            json={"title": "Tampered"},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/transactions/{tx_a['id']}", headers=headers_b
        ).status_code
        == 404
    )

    # Owner PATCH and DELETE succeed
    patch_resp = client.patch(
        f"/api/v1/transactions/{tx_a['id']}",
        headers=headers_a,
        json={"amount": "2500.00", "title": "Updated groceries"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["data"]["amount_minor"] == 250000

    assert (
        client.delete(
            f"/api/v1/transactions/{tx_a['id']}", headers=headers_a
        ).status_code
        == 204
    )
    assert (
        client.get(f"/api/v1/transactions/{tx_a['id']}", headers=headers_a).status_code
        == 404
    )


def test_tc08_tc09_pagination_search_escaping_and_income_expense_routes(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "tx_list.db")}
    )
    client = app.test_client()
    headers, inc_cat, exp_cat = _setup_user(client, "User A", "list@example.com")

    # Create income via /income and expenses via /expenses
    r_inc = client.post(
        "/api/v1/income",
        headers=headers,
        json={
            "title": "December Salary",
            "amount": "85000.00",
            "category_id": inc_cat["id"],
            "date": "2026-12-01",
            "payment_method": "bank_transfer",
        },
    )
    assert r_inc.status_code == 201
    assert r_inc.get_json()["data"]["type"] == "income"

    for idx, dt in enumerate(("2026-12-02", "2026-12-02", "2026-12-04"), start=1):
        r_exp = client.post(
            "/api/v1/expenses",
            headers=headers,
            json={
                "title": f"Expense {idx} 100% match" if idx == 2 else f"Expense {idx}",
                "amount": f"{idx * 100}.00",
                "category_id": exp_cat["id"],
                "date": dt,
                "payment_method": "upi",
            },
        )
        assert r_exp.status_code == 201

    # TC-08: page_size=1000 rejected cleanly
    assert (
        client.get("/api/v1/transactions?page_size=1000", headers=headers).status_code
        == 400
    )

    # TC-09: start_date > end_date rejected
    assert (
        client.get(
            "/api/v1/transactions?start_date=2026-12-31&end_date=2026-12-01",
            headers=headers,
        ).status_code
        == 422
    )

    # Escaped LIKE wildcard search ('100%') only matches literal '100%'
    search_resp = client.get(
        "/api/v1/transactions?search=100%25", headers=headers
    )
    assert search_resp.status_code == 200
    items = search_resp.get_json()["data"]["items"]
    assert len(items) == 1
    assert "100%" in items[0]["title"]

    # SQL injection attempt in search returns 0 rows safely
    sqli_resp = client.get(
        "/api/v1/transactions?search=%27%20OR%201=1--", headers=headers
    )
    assert sqli_resp.status_code == 200
    assert sqli_resp.get_json()["data"]["items"] == []

    # Income & Expenses endpoints return totals + pagination
    inc_list = client.get("/api/v1/income", headers=headers).get_json()
    assert inc_list["data"]["summary"]["total"] == "85000.00"
    assert inc_list["meta"]["pagination"]["total_items"] == 1

    exp_list = client.get(
        "/api/v1/expenses?page=1&page_size=2&sort_by=date&sort_order=desc",
        headers=headers,
    ).get_json()
    assert exp_list["data"]["summary"]["total"] == "600.00"
    assert exp_list["meta"]["pagination"] == {
        "page": 1,
        "page_size": 2,
        "total_items": 3,
        "total_pages": 2,
    }
