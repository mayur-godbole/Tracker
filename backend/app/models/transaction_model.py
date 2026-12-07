"""SQLite repository helpers for transactions with owner_id isolation."""

from __future__ import annotations

import sqlite3
from typing import Any

from app.db import get_db
from app.errors import NotFoundError
from app.utils.date_utils import utc_now_iso
from app.utils.money import format_minor_to_decimal

_SORT_COLUMN_MAP = {
    "date": "t.date",
    "amount": "t.amount_minor",
    "title": "t.title",
    "created_at": "t.created_at",
}


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def serialize_transaction(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Convert a joined transactions + categories row into an API dictionary."""
    if row is None:
        return None
    return {
        "id": row["id"],
        "title": row["title"],
        "amount": format_minor_to_decimal(row["amount_minor"], row["currency"]),
        "amount_minor": row["amount_minor"],
        "currency": row["currency"],
        "type": row["type"],
        "category_id": row["category_id"],
        "category": {
            "id": row["category_id"],
            "name": row["category_name"],
            "icon": row["category_icon"],
            "color": row["category_color"],
            "type": row["category_type"],
        },
        "date": row["date"],
        "payment_method": row["payment_method"],
        "description": row["description"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _build_where_clause(owner_id: int, filters: dict[str, Any]) -> tuple[str, list[Any]]:
    clauses = ["t.owner_id = ?"]
    params: list[Any] = [owner_id]

    if filters.get("type"):
        clauses.append("t.type = ?")
        params.append(filters["type"])
    if filters.get("category_id"):
        clauses.append("t.category_id = ?")
        params.append(filters["category_id"])
    if filters.get("payment_method"):
        clauses.append("t.payment_method = ?")
        params.append(filters["payment_method"])
    if filters.get("start_date"):
        clauses.append("t.date >= ?")
        params.append(filters["start_date"])
    if filters.get("end_date"):
        clauses.append("t.date <= ?")
        params.append(filters["end_date"])
    if filters.get("search"):
        pattern = f"%{_escape_like(filters['search'])}%"
        clauses.append("(t.title LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\')")
        params.extend([pattern, pattern])

    return " AND ".join(clauses), params


def list_transactions(
    owner_id: int, filters: dict[str, Any]
) -> tuple[list[dict[str, Any]], int, int]:
    """Return paginated transactions, total item count, and filtered sum in minor units."""
    conn = get_db()
    where_sql, params = _build_where_clause(owner_id, filters)

    agg_row = conn.execute(
        f"""
        SELECT COUNT(*) AS total_items, COALESCE(SUM(t.amount_minor), 0) AS total_minor
        FROM transactions t
        WHERE {where_sql}
        """,
        tuple(params),
    ).fetchone()
    total_items = int(agg_row["total_items"])
    total_minor = int(agg_row["total_minor"])

    sort_col = _SORT_COLUMN_MAP.get(filters["sort_by"], "t.date")
    sort_dir = "ASC" if filters["sort_order"] == "asc" else "DESC"
    page = int(filters["page"])
    page_size = int(filters["page_size"])
    offset = (page - 1) * page_size

    rows = conn.execute(
        f"""
        SELECT t.id, t.owner_id, t.title, t.amount_minor, t.currency, t.type,
               t.category_id, t.date, t.payment_method, t.description,
               t.created_at, t.updated_at,
               c.name AS category_name, c.icon AS category_icon,
               c.color AS category_color, c.type AS category_type
        FROM transactions t
        JOIN categories c ON c.id = t.category_id AND c.owner_id = t.owner_id
        WHERE {where_sql}
        ORDER BY {sort_col} {sort_dir}, t.id {sort_dir}
        LIMIT ? OFFSET ?
        """,
        (*params, page_size, offset),
    ).fetchall()

    items = [serialize_transaction(r) for r in rows if r is not None]
    return items, total_items, total_minor


def get_transaction_row(owner_id: int, transaction_id: int) -> sqlite3.Row | None:
    """Fetch one transaction scoped strictly to owner_id."""
    conn = get_db()
    return conn.execute(
        """
        SELECT t.id, t.owner_id, t.title, t.amount_minor, t.currency, t.type,
               t.category_id, t.date, t.payment_method, t.description,
               t.created_at, t.updated_at,
               c.name AS category_name, c.icon AS category_icon,
               c.color AS category_color, c.type AS category_type
        FROM transactions t
        JOIN categories c ON c.id = t.category_id AND c.owner_id = t.owner_id
        WHERE t.id = ? AND t.owner_id = ?
        """,
        (transaction_id, owner_id),
    ).fetchone()


def create_transaction(owner_id: int, data: dict[str, Any]) -> dict[str, Any]:
    """Insert a transaction and return the serialized record."""
    conn = get_db()
    now = utc_now_iso()
    with conn:
        cur = conn.execute(
            """
            INSERT INTO transactions (
                owner_id, title, amount_minor, currency, type, category_id,
                date, payment_method, description, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                owner_id,
                data["title"],
                data["amount_minor"],
                data["currency"],
                data["type"],
                data["category_id"],
                data["date"],
                data["payment_method"],
                data["description"],
                now,
                now,
            ),
        )
        tx_id = int(cur.lastrowid)

    row = get_transaction_row(owner_id, tx_id)
    return serialize_transaction(row)  # type: ignore[return-value]


def update_transaction(
    owner_id: int, transaction_id: int, updates: dict[str, Any]
) -> dict[str, Any]:
    """Update allowed fields on an owned transaction."""
    set_clauses: list[str] = []
    params: list[Any] = []

    for col in (
        "title",
        "amount_minor",
        "type",
        "category_id",
        "date",
        "payment_method",
        "description",
    ):
        if col in updates:
            set_clauses.append(f"{col} = ?")
            params.append(updates[col])

    now = utc_now_iso()
    set_clauses.append("updated_at = ?")
    params.append(now)
    params.extend([transaction_id, owner_id])

    conn = get_db()
    with conn:
        cur = conn.execute(
            f"UPDATE transactions SET {', '.join(set_clauses)} WHERE id = ? AND owner_id = ?",
            tuple(params),
        )
        if cur.rowcount == 0:
            raise NotFoundError("Transaction not found.")

    row = get_transaction_row(owner_id, transaction_id)
    return serialize_transaction(row)  # type: ignore[return-value]


def delete_transaction(owner_id: int, transaction_id: int) -> None:
    """Delete an owned transaction or raise 404."""
    conn = get_db()
    with conn:
        cur = conn.execute(
            "DELETE FROM transactions WHERE id = ? AND owner_id = ?",
            (transaction_id, owner_id),
        )
        if cur.rowcount == 0:
            raise NotFoundError("Transaction not found.")
