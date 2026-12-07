"""Integration tests for M2-T5: categories CRUD, uniqueness, archival, and TC-13."""

from __future__ import annotations

from app import create_app


def _register_and_login(client, full_name: str, email: str) -> str:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "ExampleStrongPass!29",
        },
    )
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "ExampleStrongPass!29"},
    )
    return res.get_json()["data"]["access_token"]


def test_category_crud_uniqueness_archival_and_idor(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "cats.db")}
    )
    client = app.test_client()

    token_a = _register_and_login(client, "User A", "a@example.com")
    token_b = _register_and_login(client, "User B", "b@example.com")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Create custom category
    create_resp = client.post(
        "/api/v1/categories",
        headers=headers_a,
        json={"name": "Pet Care", "type": "expense", "icon": "tag", "color": "#10b981"},
    )
    assert create_resp.status_code == 201
    cat_a = create_resp.get_json()["data"]["category"]
    assert cat_a["color"] == "#10B981"

    # Case-insensitive duplicate for same user & type -> 409
    dup_resp = client.post(
        "/api/v1/categories",
        headers=headers_a,
        json={"name": "  pet care ", "type": "expense", "icon": "tag", "color": "#10b981"},
    )
    assert dup_resp.status_code == 409

    # Cross-user IDOR returns 404
    assert (
        client.get(f"/api/v1/categories/{cat_a['id']}", headers=headers_b).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/categories/{cat_a['id']}",
            headers=headers_b,
            json={"name": "Hacked"},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/categories/{cat_a['id']}", headers=headers_b
        ).status_code
        == 404
    )

    # Archive hides from default list unless include_archived=true
    patch_resp = client.patch(
        f"/api/v1/categories/{cat_a['id']}",
        headers=headers_a,
        json={"is_archived": True},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["data"]["category"]["is_archived"] is True

    active_ids = [
        c["id"]
        for c in client.get("/api/v1/categories", headers=headers_a).get_json()["data"][
            "items"
        ]
    ]
    assert cat_a["id"] not in active_ids

    all_ids = [
        c["id"]
        for c in client.get(
            "/api/v1/categories?include_archived=true", headers=headers_a
        ).get_json()["data"]["items"]
    ]
    assert cat_a["id"] in all_ids

    # Unreferenced category deletes cleanly (204)
    del_resp = client.delete(f"/api/v1/categories/{cat_a['id']}", headers=headers_a)
    assert del_resp.status_code == 204


def test_tc13_delete_referenced_category_returns_409(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "cats_ref.db")}
    )
    client = app.test_client()
    token = _register_and_login(client, "User A", "a_ref@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    cats = client.get("/api/v1/categories?type=expense", headers=headers).get_json()[
        "data"
    ]["items"]
    expense_cat_id = cats[0]["id"]

    tx_resp = client.post(
        "/api/v1/transactions",
        headers=headers,
        json={
            "title": "Coffee",
            "amount": "150.00",
            "type": "expense",
            "category_id": expense_cat_id,
            "date": "2026-12-04",
            "payment_method": "upi",
        },
    )
    assert tx_resp.status_code == 201

    del_resp = client.delete(
        f"/api/v1/categories/{expense_cat_id}", headers=headers
    )
    assert del_resp.status_code == 409
