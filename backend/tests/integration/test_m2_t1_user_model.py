"""Integration tests for M2-T1: user_model SQLite repository."""

from __future__ import annotations

import pytest

from app import create_app
from app.errors import ConflictError
from app.models.user_model import (
    create_user,
    get_by_email,
    get_by_id,
    serialize_user,
    update_password,
)
from app.utils.security import hash_password, verify_password


def test_create_user_and_case_insensitive_duplicate_conflict(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "u.db")}
    )

    with app.app_context():
        user = create_user(
            full_name="Aarav Patel",
            email="Aarav@Example.com",
            password_hash=hash_password("ExampleStrongPass!29"),
        )
        assert user["id"] > 0
        assert user["email"] == "aarav@example.com"
        assert "password_hash" not in user
        assert user["notification_preferences"] == {"in_app": True, "email": False}

        with pytest.raises(ConflictError):
            create_user(
                full_name="Aarav Two",
                email="aarav@example.com",
                password_hash=hash_password("AnotherStrong!29"),
            )


def test_get_by_email_id_and_update_password_sets_token_valid_after(tmp_path):
    app = create_app(
        "testing", config_overrides={"DATABASE_PATH": str(tmp_path / "u2.db")}
    )

    with app.app_context():
        created = create_user(
            full_name="Meera Shah",
            email="meera@example.com",
            password_hash=hash_password("OldStrongPass!29"),
        )
        row = get_by_email("meera@example.com")
        assert row is not None
        assert row["token_valid_after"] is None
        assert verify_password(row["password_hash"], "OldStrongPass!29") is True

        update_password(created["id"], hash_password("NewStrongPass!99"))
        updated_row = get_by_id(created["id"])
        assert updated_row is not None
        assert updated_row["token_valid_after"] is not None
        assert verify_password(updated_row["password_hash"], "NewStrongPass!99") is True
        serialized = serialize_user(updated_row)
        assert serialized is not None
        assert "password_hash" not in serialized
        assert "token_valid_after" not in serialized
