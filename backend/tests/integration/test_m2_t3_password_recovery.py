"""Integration tests for M2-T3: forgot/reset/change password and rate limiting."""

from __future__ import annotations

from app import create_app
from app.db import open_connection
from app.utils.security import hash_token


def test_forgot_and_reset_password_single_use_and_invalidates_jwt(
    tmp_path, monkeypatch
):
    db_file = tmp_path / "reset.db"
    app = create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    client = app.test_client()

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Riya Sen",
            "email": "riya@example.com",
            "password": "OldStrongPass!29",
        },
    )
    user_id = reg.get_json()["data"]["user"]["id"]

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "riya@example.com", "password": "OldStrongPass!29"},
    )
    old_token = old_login.get_json()["data"]["access_token"]

    # Unknown email returns same generic 200 without enumeration
    unknown_resp = client.post(
        "/api/v1/auth/forgot-password", json={"email": "unknown@example.com"}
    )
    assert unknown_resp.status_code == 200

    monkeypatch.setattr("app.services.auth_service.secrets.token_urlsafe", lambda _n: "raw-reset-token-abc")
    known_resp = client.post(
        "/api/v1/auth/forgot-password", json={"email": "riya@example.com"}
    )
    assert known_resp.status_code == 200
    assert known_resp.get_json()["message"] == unknown_resp.get_json()["message"]
    assert "raw-reset-token-abc" not in str(known_resp.get_json())

    # Reset succeeds once
    reset_resp = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "raw-reset-token-abc", "new_password": "NewStrongPass!99"},
    )
    assert reset_resp.status_code == 200

    # Reuse of same token fails with 401
    reuse_resp = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "raw-reset-token-abc", "new_password": "AnotherStrong!99"},
    )
    assert reuse_resp.status_code == 401

    # Prior JWT issued before reset is now rejected
    me_old = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {old_token}"}
    )
    assert me_old.status_code == 401

    # Old password fails; new password succeeds
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "riya@example.com", "password": "OldStrongPass!29"},
        ).status_code
        == 401
    )
    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "riya@example.com", "password": "NewStrongPass!99"},
    )
    assert new_login.status_code == 200

    # Expired token test
    conn = open_connection(str(db_file))
    try:
        with conn:
            conn.execute(
                """
                INSERT INTO password_resets (owner_id, token_hash, expires_at, used_at, created_at)
                VALUES (?, ?, ?, NULL, ?)
                """,
                (
                    user_id,
                    hash_token("expired-token"),
                    "2020-01-01T00:00:00Z",
                    "2020-01-01T00:00:00Z",
                ),
            )
    finally:
        conn.close()

    expired_resp = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "expired-token", "new_password": "AnotherStrong!99"},
    )
    assert expired_resp.status_code == 401


def test_change_password_and_rate_limiting(tmp_path):
    app = create_app(
        "testing",
        config_overrides={
            "DATABASE_PATH": str(tmp_path / "change_pw.db"),
            "RATELIMIT_ENABLED": True,
        },
    )
    client = app.test_client()

    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Dev User",
            "email": "devuser@example.com",
            "password": "StartPass!123",
        },
    )
    token = client.post(
        "/api/v1/auth/login",
        json={"email": "devuser@example.com", "password": "StartPass!123"},
    ).get_json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Wrong current password -> 401
    bad_change = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "Wrong!12345", "new_password": "NextPass!456"},
    )
    assert bad_change.status_code == 401

    # Valid change -> 200 and invalidates old token
    ok_change = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "StartPass!123", "new_password": "NextPass!456"},
    )
    assert ok_change.status_code == 200
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401

    # Forgot password rate limit (5 per minute) triggers 429 on 6th request
    for _ in range(5):
        r = client.post("/api/v1/auth/forgot-password", json={"email": "x@example.com"})
        assert r.status_code == 200
    limited = client.post(
        "/api/v1/auth/forgot-password", json={"email": "x@example.com"}
    )
    assert limited.status_code == 429
    assert limited.get_json()["success"] is False
