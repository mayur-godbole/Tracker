"""Integration tests for M1-T2: app factory, SQLite connection, and /api/v1/health."""

from __future__ import annotations

import sqlite3

from app import create_app
from app.db import open_connection


def test_health_endpoint_returns_ok_and_request_id(tmp_path):
    db_file = tmp_path / "health_test.db"
    app = create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    client = app.test_client()

    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.headers.get("X-Request-ID")
    assert resp.get_json() == {
        "success": True,
        "message": "Service is healthy.",
        "data": {"status": "ok"},
        "meta": None,
    }
    assert db_file.exists()


def test_health_preserves_valid_incoming_request_id(tmp_path):
    db_file = tmp_path / "reqid_test.db"
    app = create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    client = app.test_client()

    resp = client.get("/api/v1/health", headers={"X-Request-ID": "trace-abc-123"})
    assert resp.status_code == 200
    assert resp.headers.get("X-Request-ID") == "trace-abc-123"


def test_sqlite_connection_enables_foreign_keys_and_wal(tmp_path):
    db_file = tmp_path / "pragma_test.db"
    conn = open_connection(str(db_file))
    try:
        fk = conn.execute("PRAGMA foreign_keys;").fetchone()[0]
        mode = conn.execute("PRAGMA journal_mode;").fetchone()[0]
        assert fk == 1
        assert mode.lower() == "wal"
    finally:
        conn.close()


def test_health_endpoint_returns_503_without_leaking_path_on_db_error(
    tmp_path, monkeypatch
):
    db_file = tmp_path / "broken.db"
    app = create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})

    def broken_ping():
        raise sqlite3.OperationalError(f"cannot open {db_file}")

    monkeypatch.setattr("app.routes.health_routes.ping_db", broken_ping)
    client = app.test_client()

    resp = client.get("/api/v1/health")
    assert resp.status_code == 503
    body = resp.get_json()
    assert body["success"] is False
    assert str(db_file) not in body["message"]


def test_cors_allows_configured_origin_and_blocks_unknown_origin(tmp_path):
    db_file = tmp_path / "cors_test.db"
    app = create_app(
        "testing",
        config_overrides={
            "DATABASE_PATH": str(db_file),
            "FRONTEND_ORIGINS": ["http://localhost:5173"],
        },
    )
    client = app.test_client()

    allowed = client.get(
        "/api/v1/health", headers={"Origin": "http://localhost:5173"}
    )
    assert allowed.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"

    blocked = client.get("/api/v1/health", headers={"Origin": "https://evil.example"})
    assert blocked.headers.get("Access-Control-Allow-Origin") is None
