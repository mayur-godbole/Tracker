"""Authentication business logic service."""

from __future__ import annotations

import secrets
import time
from typing import Any

from flask import current_app
from flask_jwt_extended import create_access_token

from app.errors import UnauthorizedError
from app.models.category_model import seed_default_categories
from app.models.password_reset_model import (
    create_reset_token,
    get_active_reset_token,
    mark_reset_token_used,
)
from app.models.token_blocklist_model import revoke_token
from app.models.user_model import (
    create_user,
    get_by_email,
    get_by_id,
    serialize_user,
    update_password,
)
from app.utils.date_utils import epoch_to_utc_iso
from app.utils.security import hash_password, hash_token, verify_password
from app.validators.auth_validators import (
    validate_change_password_payload,
    validate_forgot_password_payload,
    validate_login_payload,
    validate_register_payload,
    validate_reset_password_payload,
)


def register_user(payload: Any) -> dict[str, Any]:
    """Validate payload, create user with Werkzeug hash, and seed starter categories."""
    cleaned = validate_register_payload(payload)
    pw_hash = hash_password(cleaned["password"])
    user = create_user(
        full_name=cleaned["full_name"],
        email=cleaned["email"],
        password_hash=pw_hash,
    )
    seed_default_categories(int(user["id"]))
    return {"user": user}


def login_user(payload: Any, access_token_expires_seconds: int) -> dict[str, Any]:
    """Authenticate user credentials and issue a signed JWT access token."""
    cleaned = validate_login_payload(payload)
    row = get_by_email(cleaned["email"])
    if row is None or not verify_password(row["password_hash"], cleaned["password"]):
        raise UnauthorizedError("Invalid email or password.")

    user = serialize_user(row)
    assert user is not None

    access_token = create_access_token(
        identity=str(user["id"]),
        additional_claims={"auth_ts": time.time()},
    )
    return {
        "access_token": access_token,
        "token_type": "Bearer",
        "expires_in": access_token_expires_seconds,
        "user": user,
    }


def get_current_user(user_id: int) -> dict[str, Any]:
    """Fetch safe profile for the authenticated user ID."""
    row = get_by_id(user_id)
    if row is None:
        raise UnauthorizedError("Authentication required.")
    user = serialize_user(row)
    assert user is not None
    return {"user": user}


def logout_user(jti: str, user_id: int, exp_epoch: int | float) -> None:
    """Revoke the current JWT by adding its jti to the persistent blocklist."""
    revoke_token(jti=jti, owner_id=user_id, expires_at_iso=epoch_to_utc_iso(exp_epoch))


def request_password_reset(payload: Any) -> None:
    """Create a single-use hashed reset token if the email exists (generic response)."""
    cleaned = validate_forgot_password_payload(payload)
    row = get_by_email(cleaned["email"])
    if row is None:
        return

    raw_token = secrets.token_urlsafe(32)
    ttl_minutes = int(current_app.config.get("PASSWORD_RESET_TOKEN_TTL_MINUTES", 15))
    create_reset_token(
        owner_id=int(row["id"]),
        token_hash=hash_token(raw_token),
        ttl_minutes=ttl_minutes,
    )

    if current_app.config.get("PASSWORD_RESET_DEV_LOG"):
        base_url = current_app.config.get(
            "PASSWORD_RESET_BASE_URL", "http://localhost:5173/reset-password"
        )
        current_app.logger.info(
            "Development password reset link for user_id=%s: %s?token=%s",
            row["id"],
            base_url,
            raw_token,
        )


def reset_password(payload: Any) -> None:
    """Consume a valid single-use reset token, update password, and invalidate old JWTs."""
    cleaned = validate_reset_password_payload(payload)
    token_row = get_active_reset_token(hash_token(cleaned["token"]))
    if token_row is None:
        raise UnauthorizedError("Invalid or expired password reset token.")

    update_password(int(token_row["owner_id"]), hash_password(cleaned["new_password"]))
    mark_reset_token_used(int(token_row["id"]))


def change_password(user_id: int, payload: Any) -> None:
    """Verify current password, set new password, and invalidate prior JWTs."""
    cleaned = validate_change_password_payload(payload)
    row = get_by_id(user_id)
    if row is None or not verify_password(
        row["password_hash"], cleaned["current_password"]
    ):
        raise UnauthorizedError("Current password is incorrect.")

    update_password(user_id, hash_password(cleaned["new_password"]))
