"""SQLite repository helpers for single-use password reset tokens."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta, timezone

from app.db import get_db
from app.utils.date_utils import utc_now_iso


def create_reset_token(owner_id: int, token_hash: str, ttl_minutes: int) -> None:
    """Invalidate unused prior tokens for this user and store a new hashed reset token."""
    conn = get_db()
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    expires_iso = (now_dt + timedelta(minutes=ttl_minutes)).strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )

    with conn:
        conn.execute(
            "UPDATE password_resets SET used_at = ? WHERE owner_id = ? AND used_at IS NULL",
            (now_iso, owner_id),
        )
        conn.execute(
            """
            INSERT INTO password_resets (owner_id, token_hash, expires_at, used_at, created_at)
            VALUES (?, ?, ?, NULL, ?)
            """,
            (owner_id, token_hash, expires_iso, now_iso),
        )


def get_active_reset_token(token_hash: str) -> sqlite3.Row | None:
    """Fetch a reset token row only if unused and not expired."""
    conn = get_db()
    now_iso = utc_now_iso()
    return conn.execute(
        """
        SELECT id, owner_id, token_hash, expires_at, used_at
        FROM password_resets
        WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
        """,
        (token_hash, now_iso),
    ).fetchone()


def mark_reset_token_used(reset_id: int) -> None:
    """Mark a password reset token as consumed."""
    conn = get_db()
    now_iso = utc_now_iso()
    with conn:
        conn.execute(
            "UPDATE password_resets SET used_at = ? WHERE id = ? AND used_at IS NULL",
            (now_iso, reset_id),
        )
