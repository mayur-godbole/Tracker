"""Integration tests for M2-T2: register, login, me, logout, and JWT errors."""

from __future__ import annotations

from datetime import timedelta

from flask_jwt_extended import create_access_token

from app import create_app
from app.db import open_connection
from app.models.category_model import DEFAULT_STARTER_CATEGORIES


def test_tc01_register_creates_user_hashes_password_and_seeds_categories(tmp_path):
    db_file = tmp_path / "auth_tc01.db"
    app = create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    client = app.test_client()

    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Aarav Patel",
            "email": "Aarav@Example.com",
            "password": "ExampleStrongPass!29",
        },
    )
    assert resp.status_code == 201
    body = resp.get_json()
    assert body["success"] is True
    user = body["data"]["user"]
    assert user["email"] == "aarav@example.com"
    assert "password" not in user
    assert "password_hash" not in user

    conn = open_connection(str(db_file))
    try:
        db_user = conn.execute(
            "SELECT password_hash FROM users WHERE id = ?", (user["id"],)
        ).fetchone()
        assert db_user is not None
        assert db_user["password_hash"] != "ExampleStrongPass!29"

        cat_count = conn.execute(
            "SELECT COUNT(*) AS cnt FROM categories WHERE owner_id = ?", (user["id"],)
        ).fetchone()["cnt"]
        assert cat_count == len(DEFAULT_STARTER_CATEGORIES)
    finally:
        conn.close()


def test_tc02_register_duplicate_email_case_insensitive_returns_409(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "auth_tc02.db")}
    )
    client = app.test_client()

    payload = {
        "full_name": "Aarav Patel",
        "email": "aarav@example.com",
        "password": "ExampleStrongPass!29",
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201

    dup = client.post(
        "/api/v1/auth/register",
        json={**payload, "email": "AARAV@EXAMPLE.COM"},
    )
    assert dup.status_code == 409
    assert dup.get_json()["success"] is False


def test_tc03_login_success_and_generic_401_on_bad_credentials(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "auth_tc03.db")}
    )
    client = app.test_client()

    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Meera Shah",
            "email": "meera@example.com",
            "password": "ExampleStrongPass!29",
        },
    )

    ok = client.post(
        "/api/v1/auth/login",
        json={"email": "MEERA@example.com", "password": "ExampleStrongPass!29"},
    )
    assert ok.status_code == 200
    data = ok.get_json()["data"]
    assert data["token_type"] == "Bearer"
    assert data["expires_in"] == 3600
    assert data["access_token"]
    assert "password_hash" not in data["user"]

    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "meera@example.com", "password": "WrongPassword!29"},
    )
    unknown_email = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPassword!29"},
    )
    assert bad_pw.status_code == 401
    assert unknown_email.status_code == 401
    assert bad_pw.get_json()["message"] == unknown_email.get_json()["message"]


def test_tc04_and_logout_revocation_and_tc15_expired_jwt(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "auth_tc04.db")}
    )
    client = app.test_client()

    # TC-04: missing JWT returns 401
    no_auth = client.get("/api/v1/auth/me")
    assert no_auth.status_code == 401
    assert no_auth.get_json()["success"] is False

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Kabir Verma",
            "email": "kabir@example.com",
            "password": "ExampleStrongPass!29",
        },
    )
    user_id = reg.get_json()["data"]["user"]["id"]

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "kabir@example.com", "password": "ExampleStrongPass!29"},
    )
    token = login.get_json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.get_json()["data"]["user"]["email"] == "kabir@example.com"

    # Logout revokes token in blocklist
    logout_resp = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200
    after_logout = client.get("/api/v1/auth/me", headers=headers)
    assert after_logout.status_code == 401

    # TC-15: expired JWT returns 401
    with app.app_context():
        expired_token = create_access_token(
            identity=str(user_id),
            expires_delta=timedelta(seconds=-1),
        )
    expired_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert expired_resp.status_code == 401
    assert expired_resp.get_json()["success"] is False
