"""SQLite repository helpers for savings goals and goal contributions."""

from __future__ import annotations

import sqlite3
from typing import Any

from app.db import get_db
from app.errors import NotFoundError
from app.utils.date_utils import utc_now_iso
from app.utils.money import format_minor_to_decimal


def serialize_goal_base(row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None
    return {
        "id": row["id"],
        "title": row["title"],
        "target_amount_minor": int(row["target_amount_minor"]),
        "saved_amount_minor": int(row["saved_amount_minor"]),
        "currency": row["currency"],
        "target_date": row["target_date"],
        "description": row["description"],
        "status": row["status"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def serialize_contribution(
    row: sqlite3.Row | None, currency: str
) -> dict[str, Any] | None:
    if row is None:
        return None
    amount_minor = int(row["amount_minor"])
    return {
        "id": row["id"],
        "goal_id": row["goal_id"],
        "type": row["type"],
        "amount_minor": amount_minor,
        "amount": format_minor_to_decimal(amount_minor, currency),
        "date": row["date"],
        "note": row["note"],
        "created_at": row["created_at"],
    }


def create_goal(
    owner_id: int,
    *,
    title: str,
    target_amount_minor: int,
    currency: str,
    target_date: str,
    description: str,
) -> dict[str, Any]:
    conn = get_db()
    now = utc_now_iso()
    cur = conn.execute(
        """
        INSERT INTO savings_goals (
            owner_id, title, target_amount_minor, saved_amount_minor,
            currency, target_date, description, status, created_at, updated_at
        )
        VALUES (?, ?, ?, 0, ?, ?, ?, 'active', ?, ?)
        """,
        (owner_id, title, target_amount_minor, currency, target_date, description, now, now),
    )
    conn.commit()
    created = get_by_id(owner_id, cur.lastrowid)
    if created is None:
        raise NotFoundError("Savings goal not found.")
    return created


def get_by_id(owner_id: int, goal_id: int) -> dict[str, Any] | None:
    conn = get_db()
    row = conn.execute(
        """
        SELECT id, title, target_amount_minor, saved_amount_minor, currency,
               target_date, description, status, created_at, updated_at
        FROM savings_goals
        WHERE id = ? AND owner_id = ?
        """,
        (goal_id, owner_id),
    ).fetchone()
    return serialize_goal_base(row)


def list_goals(
    owner_id: int,
    *,
    status: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[dict[str, Any]], int]:
    conn = get_db()
    clauses = ["owner_id = ?"]
    params: list[Any] = [owner_id]
    if status:
        clauses.append("status = ?")
        params.append(status)

    where_sql = " AND ".join(clauses)
    total_row = conn.execute(
        f"SELECT COUNT(*) AS total FROM savings_goals WHERE {where_sql}",
        params,
    ).fetchone()
    total_items = int(total_row["total"]) if total_row else 0

    offset = (page - 1) * page_size
    rows = conn.execute(
        f"""
        SELECT id, title, target_amount_minor, saved_amount_minor, currency,
               target_date, description, status, created_at, updated_at
        FROM savings_goals
        WHERE {where_sql}
        ORDER BY (status = 'archived') ASC, target_date ASC, id DESC
        LIMIT ? OFFSET ?
        """,
        [*params, page_size, offset],
    ).fetchall()

    items = [
        serialized
        for row in rows
        if (serialized := serialize_goal_base(row)) is not None
    ]
    return items, total_items


def list_contributions(
    owner_id: int, goal_id: int, currency: str
) -> list[dict[str, Any]]:
    conn = get_db()
    rows = conn.execute(
        """
        SELECT id, goal_id, type, amount_minor, date, note, created_at
        FROM goal_contributions
        WHERE goal_id = ? AND owner_id = ?
        ORDER BY date DESC, id DESC
        """,
        (goal_id, owner_id),
    ).fetchall()
    return [
        serialized
        for row in rows
        if (serialized := serialize_contribution(row, currency)) is not None
    ]


def update_goal(
    owner_id: int, goal_id: int, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = get_by_id(owner_id, goal_id)
    if existing is None:
        raise NotFoundError("Savings goal not found.")

    assignments: list[str] = []
    params: list[Any] = []
    for field in ("title", "target_amount_minor", "target_date", "description", "status"):
        if field in updates:
            assignments.append(f"{field} = ?")
            params.append(updates[field])

    assignments.append("updated_at = ?")
    params.append(utc_now_iso())
    params.extend([goal_id, owner_id])

    conn = get_db()
    conn.execute(
        f"UPDATE savings_goals SET {', '.join(assignments)} WHERE id = ? AND owner_id = ?",
        params,
    )
    conn.commit()

    updated = get_by_id(owner_id, goal_id)
    if updated is None:
        raise NotFoundError("Savings goal not found.")
    return updated


def add_contribution(
    owner_id: int,
    goal_id: int,
    *,
    contrib_type: str,
    amount_minor: int,
    contrib_date: str,
    note: str,
    new_saved_minor: int,
    new_status: str,
    currency: str,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Atomically insert contribution and update goal saved_amount_minor + status."""
    conn = get_db()
    now = utc_now_iso()
    with conn:
        cur = conn.execute(
            """
            INSERT INTO goal_contributions (
                goal_id, owner_id, type, amount_minor, date, note, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (goal_id, owner_id, contrib_type, amount_minor, contrib_date, note, now),
        )
        conn.execute(
            """
            UPDATE savings_goals
            SET saved_amount_minor = ?, status = ?, updated_at = ?
            WHERE id = ? AND owner_id = ?
            """,
            (new_saved_minor, new_status, now, goal_id, owner_id),
        )
        contrib_row = conn.execute(
            """
            SELECT id, goal_id, type, amount_minor, date, note, created_at
            FROM goal_contributions
            WHERE id = ? AND owner_id = ?
            """,
            (cur.lastrowid, owner_id),
        ).fetchone()

    updated_goal = get_by_id(owner_id, goal_id)
    contribution = serialize_contribution(contrib_row, currency)
    if updated_goal is None or contribution is None:
        raise NotFoundError("Savings goal not found.")
    return updated_goal, contribution


def delete_goal(owner_id: int, goal_id: int) -> None:
    conn = get_db()
    cur = conn.execute(
        "DELETE FROM savings_goals WHERE id = ? AND owner_id = ?",
        (goal_id, owner_id),
    )
    conn.commit()
    if cur.rowcount == 0:
        raise NotFoundError("Savings goal not found.")
