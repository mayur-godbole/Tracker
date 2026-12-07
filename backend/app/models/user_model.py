"""SQLite repository helpers for the users table."""

from __future__ import annotations

import sqlite3
from typing import Any

from app.db import get_db
from app.errors import ConflictError
from app.utils.date_utils import utc_now_iso, utc_now_precise_iso


def serialize_user(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Convert a users SQLite row into a safe API dictionary (never includes password_hash)."""
    if row is None:
        return None
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "currency": row["currency"],
        "timezone": row["timezone"],
        "theme": row["theme"],
        "notification_preferences": {
            "in_app": bool(row["notify_in_app"]),
            "email": bool(row["notify_email"]),
        },
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def get_by_email(email_normalized: str) -> sqlite3.Row | None:
    """Fetch a full user row (including password_hash for auth check) by normalized email."""
    conn = get_db()
    return conn.execute(
        """
        SELECT id, full_name, email, password_hash, currency, timezone, theme,
               notify_in_app, notify_email, token_valid_after, created_at, updated_at
        FROM users
        WHERE email = ?
        """,
        (email_normalized,),
    ).fetchone()


def get_by_id(user_id: int) -> sqlite3.Row | None:
    """Fetch a user row by primary key."""
    conn = get_db()
    return conn.execute(
        """
        SELECT id, full_name, email, password_hash, currency, timezone, theme,
               notify_in_app, notify_email, token_valid_after, created_at, updated_at
        FROM users
        WHERE id = ?
        """,
        (user_id,),
    ).fetchone()


def create_user(
    *,
    full_name: str,
    email: str,
    password_hash: str,
    currency: str = "INR",
    timezone: str = "UTC",
) -> dict[str, Any]:
    """Insert a new user and return the safe serialized user dictionary."""
    conn = get_db()
    now = utc_now_iso()
    normalized_email = email.strip().lower()

    try:
        with conn:
            cursor = conn.execute(
                """
                INSERT INTO users (
                    full_name, email, password_hash, currency, timezone,
                    theme, notify_in_app, notify_email, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 'system', 1, 0, ?, ?)
                """,
                (full_name, normalized_email, password_hash, currency, timezone, now, now),
            )
            user_id = cursor.lastrowid
    except sqlite3.IntegrityError as exc:
        raise ConflictError(
            "An account with this email already exists.",
            errors=[
                {
                    "field": "email",
                    "code": "email_already_exists",
                    "message": "An account with this email already exists.",
                }
            ],
        ) from exc

    created = get_by_id(int(user_id))
    return serialize_user(created)  # type: ignore[return-value]


def update_password(user_id: int, new_password_hash: str) -> None:
    """Update user's password_hash and invalidate tokens issued before now."""
    conn = get_db()
    now = utc_now_iso()
    valid_after = utc_now_precise_iso()
    with conn:
        conn.execute(
            """
            UPDATE users
            SET password_hash = ?, token_valid_after = ?, updated_at = ?
            WHERE id = ?
            """,
            (new_password_hash, valid_after, now, user_id),
        )
