"""Unit tests for M2-T1: auth validators and Werkzeug password hashing."""

from __future__ import annotations

import pytest

from app.errors import BadRequestError, ValidationError
from app.utils.security import hash_password, hash_token, verify_password
from app.validators.auth_validators import (
    validate_change_password_payload,
    validate_forgot_password_payload,
    validate_login_payload,
    validate_register_payload,
    validate_reset_password_payload,
)


def test_werkzeug_password_hash_and_verify():
    pw_hash = hash_password("ExampleStrongPass!29")
    assert pw_hash != "ExampleStrongPass!29"
    assert verify_password(pw_hash, "ExampleStrongPass!29") is True
    assert verify_password(pw_hash, "WrongPass!29") is False
    assert verify_password(pw_hash, "") is False


def test_hash_token_is_deterministic_sha256_and_not_plaintext():
    digest = hash_token("raw-secret-token")
    assert len(digest) == 64
    assert digest != "raw-secret-token"
    assert digest == hash_token("raw-secret-token")


def test_validate_register_payload_normalizes_email_and_trims_name():
    cleaned = validate_register_payload(
        {
            "full_name": "  Aarav Patel  ",
            "email": "  AARAV@Example.COM ",
            "password": "ExampleStrongPass!29",
        }
    )
    assert cleaned == {
        "full_name": "Aarav Patel",
        "email": "aarav@example.com",
        "password": "ExampleStrongPass!29",
    }


def test_validate_register_payload_rejects_weak_password_and_short_name():
    with pytest.raises(ValidationError) as exc:
        validate_register_payload(
            {"full_name": "A", "email": "bad-email", "password": "weak"}
        )
    fields = {err["field"] for err in exc.value.errors}
    assert fields == {"full_name", "email", "password"}


def test_validate_login_forgot_reset_and_change_password_payloads():
    with pytest.raises(BadRequestError):
        validate_login_payload(["not", "a", "dict"])

    assert validate_forgot_password_payload({"email": " USER@Example.com "}) == {
        "email": "user@example.com"
    }

    with pytest.raises(ValidationError):
        validate_reset_password_payload({"token": "", "new_password": "short"})

    with pytest.raises(ValidationError):
        validate_change_password_payload(
            {"current_password": "", "new_password": "short"}
        )
