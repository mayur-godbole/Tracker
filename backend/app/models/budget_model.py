"""SQLite repository helpers for monthly budgets with owner_id isolation."""

from __future__ import annotations

import calendar
import json
import sqlite3
from typing import Any

from app.db import get_db
from app.errors import ConflictError, NotFoundError
from app.utils.date_utils import utc_now_iso


def _month_date_bounds(month: str) -> tuple[str, str]:
    year_int, month_int = (int(part) for part in month.split("-"))
    last_day = calendar.monthrange(year_int, month_int)[1]
    return f"{month}-01", f"{month}-{last_day:02d}"


def serialize_budget_base(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Serialize a budgets + optional categories row without derived spend metrics."""
    if row is None:
        return None
    category = None
    if row["category_id"] is not None:
        category = {
            "id": row["category_id"],
            "name": row["category_name"],
            "icon": row["category_icon"],
            "color": row["category_color"],
            "type": row["category_type"],
        }
    return {
        "id": row["id"],
        "name": row["name"],
        "amount_minor": int(row["amount_minor"]),
        "currency": row["currency"],
        "period": row["period"],
        "month": row["month"],
        "category_id": row["category_id"],
        "budget_scope": row["budget_scope"],
        "category": category,
        "alert_thresholds": json.loads(row["alert_thresholds"]),
        "is_archived": bool(row["is_archived"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def fetch_spent_minor(
    owner_id: int, month: str, category_id: int | None = None
) -> int:
    """Sum expense amount_minor for owner_id within month (overall or per category)."""
    start_date, end_date = _month_date_bounds(month)
    conn = get_db()
    if category_id is None:
        row = conn.execute(
            """
            SELECT COALESCE(SUM(amount_minor), 0) AS spent_minor
            FROM transactions
            WHERE owner_id = ? AND type = 'expense' AND date >= ? AND date <= ?
            """,
            (owner_id, start_date, end_date),
        ).fetchone()
    else:
        row = conn.execute(
            """
            SELECT COALESCE(SUM(amount_minor), 0) AS spent_minor
            FROM transactions
            WHERE owner_id = ? AND type = 'expense' AND category_id = ?
              AND date >= ? AND date <= ?
            """,
            (owner_id, category_id, start_date, end_date),
        ).fetchone()
    return int(row["spent_minor"]) if row else 0


def create_budget(
    owner_id: int,
    *,
    name: str,
    amount_minor: int,
    currency: str,
    month: str,
    category_id: int | None,
    alert_thresholds: list[int],
) -> dict[str, Any]:
    """Insert a monthly budget; raise 409 ConflictError if active scope already exists."""
    conn = get_db()
    now = utc_now_iso()
    budget_scope = "overall" if category_id is None else str(category_id)
    thresholds_json = json.dumps(alert_thresholds)

    try:
        cur = conn.execute(
            """
            INSERT INTO budgets (
                owner_id, name, amount_minor, currency, period, month,
                category_id, budget_scope, alert_thresholds, is_archived,
                created_at, updated_at
            )
            VALUES (?, ?, ?, ?, 'monthly', ?, ?, ?, ?, 0, ?, ?)
            """,
            (
                owner_id,
                name,
                amount_minor,
                currency,
                month,
                category_id,
                budget_scope,
                thresholds_json,
                now,
                now,
            ),
        )
        conn.commit()
    except sqlite3.IntegrityError as exc:
        raise ConflictError(
            "An active budget for this month and scope already exists."
        ) from exc

    created = get_by_id(owner_id, cur.lastrowid)
    if created is None:
        raise NotFoundError("Budget not found.")
    return created


def get_by_id(owner_id: int, budget_id: int) -> dict[str, Any] | None:
    """Fetch a single budget scoped strictly by owner_id."""
    conn = get_db()
    row = conn.execute(
        """
        SELECT b.id, b.owner_id, b.name, b.amount_minor, b.currency, b.period,
               b.month, b.category_id, b.budget_scope, b.alert_thresholds,
               b.is_archived, b.created_at, b.updated_at,
               c.name AS category_name, c.icon AS category_icon,
               c.color AS category_color, c.type AS category_type
        FROM budgets b
        LEFT JOIN categories c ON c.id = b.category_id AND c.owner_id = b.owner_id
        WHERE b.id = ? AND b.owner_id = ?
        """,
        (budget_id, owner_id),
    ).fetchone()
    return serialize_budget_base(row)


def list_budgets(
    owner_id: int,
    *,
    month: str | None = None,
    is_archived: bool | None = False,
) -> list[dict[str, Any]]:
    """List budgets for owner_id filtered optionally by month and archive flag."""
    conn = get_db()
    clauses = ["b.owner_id = ?"]
    params: list[Any] = [owner_id]

    if month:
        clauses.append("b.month = ?")
        params.append(month)
    if is_archived is not None:
        clauses.append("b.is_archived = ?")
        params.append(1 if is_archived else 0)

    where_sql = " AND ".join(clauses)
    rows = conn.execute(
        f"""
        SELECT b.id, b.owner_id, b.name, b.amount_minor, b.currency, b.period,
               b.month, b.category_id, b.budget_scope, b.alert_thresholds,
               b.is_archived, b.created_at, b.updated_at,
               c.name AS category_name, c.icon AS category_icon,
               c.color AS category_color, c.type AS category_type
        FROM budgets b
        LEFT JOIN categories c ON c.id = b.category_id AND c.owner_id = b.owner_id
        WHERE {where_sql}
        ORDER BY b.month DESC, (b.category_id IS NOT NULL) ASC, b.id DESC
        """,
        params,
    ).fetchall()
    return [
        serialized
        for row in rows
        if (serialized := serialize_budget_base(row)) is not None
    ]


def list_active_matching_budgets(
    owner_id: int, month: str, category_id: int | None = None
) -> list[dict[str, Any]]:
    """Fetch active budgets in month matching overall scope and/or category_id."""
    conn = get_db()
    if category_id is None:
        rows = conn.execute(
            """
            SELECT b.id, b.owner_id, b.name, b.amount_minor, b.currency, b.period,
                   b.month, b.category_id, b.budget_scope, b.alert_thresholds,
                   b.is_archived, b.created_at, b.updated_at,
                   c.name AS category_name, c.icon AS category_icon,
                   c.color AS category_color, c.type AS category_type
            FROM budgets b
            LEFT JOIN categories c ON c.id = b.category_id AND c.owner_id = b.owner_id
            WHERE b.owner_id = ? AND b.month = ? AND b.is_archived = 0
            """,
            (owner_id, month),
        ).fetchall()
    else:
        rows = conn.execute(
            """
            SELECT b.id, b.owner_id, b.name, b.amount_minor, b.currency, b.period,
                   b.month, b.category_id, b.budget_scope, b.alert_thresholds,
                   b.is_archived, b.created_at, b.updated_at,
                   c.name AS category_name, c.icon AS category_icon,
                   c.color AS category_color, c.type AS category_type
            FROM budgets b
            LEFT JOIN categories c ON c.id = b.category_id AND c.owner_id = b.owner_id
            WHERE b.owner_id = ? AND b.month = ? AND b.is_archived = 0
              AND (b.category_id IS NULL OR b.category_id = ?)
            """,
            (owner_id, month, category_id),
        ).fetchall()
    return [
        serialized
        for row in rows
        if (serialized := serialize_budget_base(row)) is not None
    ]


def update_budget(
    owner_id: int, budget_id: int, updates: dict[str, Any]
) -> dict[str, Any]:
    """Update owned budget fields; raise 404 if missing/foreign or 409 on conflict."""
    existing = get_by_id(owner_id, budget_id)
    if existing is None:
        raise NotFoundError("Budget not found.")

    assignments: list[str] = []
    params: list[Any] = []
    if "name" in updates:
        assignments.append("name = ?")
        params.append(updates["name"])
    if "amount_minor" in updates:
        assignments.append("amount_minor = ?")
        params.append(updates["amount_minor"])
    if "alert_thresholds" in updates:
        assignments.append("alert_thresholds = ?")
        params.append(json.dumps(updates["alert_thresholds"]))
    if "is_archived" in updates:
        assignments.append("is_archived = ?")
        params.append(updates["is_archived"])

    assignments.append("updated_at = ?")
    params.append(utc_now_iso())
    params.extend([budget_id, owner_id])

    conn = get_db()
    try:
        conn.execute(
            f"UPDATE budgets SET {', '.join(assignments)} WHERE id = ? AND owner_id = ?",
            params,
        )
        conn.commit()
    except sqlite3.IntegrityError as exc:
        raise ConflictError(
            "An active budget for this month and scope already exists."
        ) from exc

    updated = get_by_id(owner_id, budget_id)
    if updated is None:
        raise NotFoundError("Budget not found.")
    return updated


def delete_budget(owner_id: int, budget_id: int) -> None:
    """Delete an owned budget; raise 404 if absent or owned by another user."""
    conn = get_db()
    cur = conn.execute(
        "DELETE FROM budgets WHERE id = ? AND owner_id = ?",
        (budget_id, owner_id),
    )
    conn.commit()
    if cur.rowcount == 0:
        raise NotFoundError("Budget not found.")
