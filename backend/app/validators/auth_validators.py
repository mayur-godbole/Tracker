"""Validation and normalization helpers for authentication payloads."""

from __future__ import annotations

import re
from typing import Any

from app.errors import BadRequestError, ValidationError

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_SPECIAL_RE = re.compile(r"[^A-Za-z0-9]")

MIN_NAME_LEN = 2
MAX_NAME_LEN = 80
MAX_EMAIL_LEN = 254
MIN_PASSWORD_LEN = 10
MAX_PASSWORD_LEN = 128


def _require_dict(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise BadRequestError("Request body must be a JSON object.")
    return payload


def normalize_email(raw_email: Any) -> str:
    """Trim and lowercase email, raising ValidationError if invalid."""
    if not isinstance(raw_email, str):
        raise ValidationError(
            errors=[{"field": "email", "code": "required", "message": "Email is required."}]
        )
    email = raw_email.strip().lower()
    if not email:
        raise ValidationError(
            errors=[{"field": "email", "code": "required", "message": "Email is required."}]
        )
    if len(email) > MAX_EMAIL_LEN or not _EMAIL_RE.match(email):
        raise ValidationError(
            errors=[{"field": "email", "code": "invalid_email", "message": "Enter a valid email address."}]
        )
    return email


def validate_password_strength(raw_password: Any, field: str = "password") -> str:
    """Enforce 10-128 chars with upper, lower, digit, and special character."""
    if not isinstance(raw_password, str) or not raw_password:
        raise ValidationError(
            errors=[{"field": field, "code": "required", "message": "Password is required."}]
        )
    if len(raw_password) < MIN_PASSWORD_LEN or len(raw_password) > MAX_PASSWORD_LEN:
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "invalid_length",
                    "message": f"Password must be between {MIN_PASSWORD_LEN} and {MAX_PASSWORD_LEN} characters.",
                }
            ]
        )
    has_upper = any(ch.isupper() for ch in raw_password)
    has_lower = any(ch.islower() for ch in raw_password)
    has_digit = any(ch.isdigit() for ch in raw_password)
    has_special = bool(_SPECIAL_RE.search(raw_password))
    if not (has_upper and has_lower and has_digit and has_special):
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "weak_password",
                    "message": "Password must include uppercase, lowercase, number, and special character.",
                }
            ]
        )
    return raw_password


def validate_register_payload(payload: Any) -> dict[str, str]:
    """Validate POST /auth/register payload."""
    data = _require_dict(payload)
    errors: list[dict[str, str]] = []

    raw_name = data.get("full_name")
    full_name = raw_name.strip() if isinstance(raw_name, str) else ""
    if len(full_name) < MIN_NAME_LEN or len(full_name) > MAX_NAME_LEN:
        errors.append(
            {
                "field": "full_name",
                "code": "invalid_length",
                "message": f"Full name must be between {MIN_NAME_LEN} and {MAX_NAME_LEN} characters.",
            }
        )

    email = ""
    try:
        email = normalize_email(data.get("email"))
    except ValidationError as exc:
        errors.extend(exc.errors)

    password = ""
    try:
        password = validate_password_strength(data.get("password"), field="password")
    except ValidationError as exc:
        errors.extend(exc.errors)

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {"full_name": full_name, "email": email, "password": password}


def validate_login_payload(payload: Any) -> dict[str, str]:
    """Validate POST /auth/login payload without leaking password rules."""
    data = _require_dict(payload)
    errors: list[dict[str, str]] = []

    email = ""
    try:
        email = normalize_email(data.get("email"))
    except ValidationError as exc:
        errors.extend(exc.errors)

    password = data.get("password")
    if not isinstance(password, str) or not password or len(password) > MAX_PASSWORD_LEN:
        errors.append(
            {"field": "password", "code": "required", "message": "Password is required."}
        )

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {"email": email, "password": password}


def validate_forgot_password_payload(payload: Any) -> dict[str, str]:
    """Validate POST /auth/forgot-password payload."""
    data = _require_dict(payload)
    return {"email": normalize_email(data.get("email"))}


def validate_reset_password_payload(payload: Any) -> dict[str, str]:
    """Validate POST /auth/reset-password payload."""
    data = _require_dict(payload)
    errors: list[dict[str, str]] = []

    raw_token = data.get("token")
    token = raw_token.strip() if isinstance(raw_token, str) else ""
    if not token:
        errors.append(
            {"field": "token", "code": "required", "message": "Reset token is required."}
        )

    new_password = ""
    try:
        new_password = validate_password_strength(data.get("new_password"), field="new_password")
    except ValidationError as exc:
        errors.extend(exc.errors)

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {"token": token, "new_password": new_password}


def validate_change_password_payload(payload: Any) -> dict[str, str]:
    """Validate POST /auth/change-password payload."""
    data = _require_dict(payload)
    errors: list[dict[str, str]] = []

    current_password = data.get("current_password")
    if not isinstance(current_password, str) or not current_password:
        errors.append(
            {
                "field": "current_password",
                "code": "required",
                "message": "Current password is required.",
            }
        )

    new_password = ""
    try:
        new_password = validate_password_strength(data.get("new_password"), field="new_password")
    except ValidationError as exc:
        errors.extend(exc.errors)

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {"current_password": current_password, "new_password": new_password}
