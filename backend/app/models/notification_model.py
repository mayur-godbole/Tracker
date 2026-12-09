"""SQLite repository helpers for user notifications with owner_id isolation."""

from __future__ import annotations

import sqlite3
from typing import Any

from app.db import get_db
from app.errors import NotFoundError
from app.utils.date_utils import utc_now_iso


def serialize_notification(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Convert a notifications SQLite row into an API-safe dictionary."""
    if row is None:
        return None
    return {
        "id": row["id"],
        "type": row["type"],
        "title": row["title"],
        "message": row["message"],
        "related_table": row["related_table"],
        "related_id": row["related_id"],
        "is_read": bool(row["is_read"]),
        "created_at": row["created_at"],
    }


def create_notification(
    owner_id: int,
    *,
    notif_type: str,
    title: str,
    message: str,
    related_table: str | None = None,
    related_id: int | None = None,
    dedup_key: str | None = None,
    commit: bool = True,
) -> dict[str, Any] | None:
    """Insert a notification, silently skipping duplicates when dedup_key matches."""
    conn = get_db()
    now = utc_now_iso()
    cur = conn.execute(
        """
        INSERT OR IGNORE INTO notifications (
            owner_id, type, title, message, related_table, related_id,
            dedup_key, is_read, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
        """,
        (
            owner_id,
            notif_type,
            title.strip()[:100],
            message.strip()[:300],
            related_table,
            related_id,
            dedup_key,
            now,
        ),
    )
    if commit:
        conn.commit()
    if cur.rowcount == 0 or not cur.lastrowid:
        return None
    return get_by_id(owner_id, cur.lastrowid)


def get_by_id(owner_id: int, notification_id: int) -> dict[str, Any] | None:
    """Fetch a single notification scoped by owner_id."""
    conn = get_db()
    row = conn.execute(
        """
        SELECT id, type, title, message, related_table, related_id, is_read, created_at
        FROM notifications
        WHERE id = ? AND owner_id = ?
        """,
        (notification_id, owner_id),
    ).fetchone()
    return serialize_notification(row)


def list_notifications(
    owner_id: int,
    *,
    page: int = 1,
    page_size: int = 20,
    unread_only: bool = False,
) -> tuple[list[dict[str, Any]], int, int]:
    """Return paginated notifications, filtered total count, and total unread count."""
    conn = get_db()
    clauses = ["owner_id = ?"]
    params: list[Any] = [owner_id]
    if unread_only:
        clauses.append("is_read = 0")

    where_sql = " AND ".join(clauses)
    total_row = conn.execute(
        f"SELECT COUNT(*) AS total FROM notifications WHERE {where_sql}",
        params,
    ).fetchone()
    total_items = int(total_row["total"]) if total_row else 0

    unread_row = conn.execute(
        "SELECT COUNT(*) AS unread FROM notifications WHERE owner_id = ? AND is_read = 0",
        (owner_id,),
    ).fetchone()
    unread_count = int(unread_row["unread"]) if unread_row else 0

    offset = (page - 1) * page_size
    rows = conn.execute(
        f"""
        SELECT id, type, title, message, related_table, related_id, is_read, created_at
        FROM notifications
        WHERE {where_sql}
        ORDER BY created_at DESC, id DESC
        LIMIT ? OFFSET ?
        """,
        [*params, page_size, offset],
    ).fetchall()

    items = [serialize_notification(r) for r in rows if r is not None]
    return items, total_items, unread_count


def mark_read(owner_id: int, notification_id: int) -> dict[str, Any]:
    """Idempotently mark an owned notification as read; raise 404 if absent/foreign."""
    existing = get_by_id(owner_id, notification_id)
    if existing is None:
        raise NotFoundError("Notification not found.")

    if not existing["is_read"]:
        conn = get_db()
        conn.execute(
            "UPDATE notifications SET is_read = 1 WHERE id = ? AND owner_id = ?",
            (notification_id, owner_id),
        )
        conn.commit()
        updated = get_by_id(owner_id, notification_id)
        if updated is not None:
            return updated

    return existing


def mark_all_read(owner_id: int) -> int:
    """Mark all unread notifications for owner_id as read and return updated_count."""
    conn = get_db()
    cur = conn.execute(
        "UPDATE notifications SET is_read = 1 WHERE owner_id = ? AND is_read = 0",
        (owner_id,),
    )
    conn.commit()
    return int(cur.rowcount)
