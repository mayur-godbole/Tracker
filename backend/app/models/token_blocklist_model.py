"""SQLite repository helpers for revoked JWT tokens."""

from __future__ import annotations

from app.db import get_db
from app.utils.date_utils import utc_now_iso


def revoke_token(jti: str, owner_id: int, expires_at_iso: str) -> None:
    """Store a revoked JWT identifier in the persistent blocklist."""
    conn = get_db()
    now = utc_now_iso()
    with conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO token_blocklist (jti, owner_id, expires_at, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (jti, owner_id, expires_at_iso, now),
        )


def is_token_revoked(jti: str) -> bool:
    """Return True if the JWT identifier exists in the blocklist."""
    conn = get_db()
    row = conn.execute(
        "SELECT 1 FROM token_blocklist WHERE jti = ?",
        (jti,),
    ).fetchone()
    return row is not None


def purge_expired_tokens() -> None:
    """Delete blocklist rows whose tokens have already expired."""
    conn = get_db()
    now = utc_now_iso()
    with conn:
        conn.execute(
            "DELETE FROM token_blocklist WHERE expires_at < ?",
            (now,),
        )
