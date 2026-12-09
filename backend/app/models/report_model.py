"""Parameterized SQLite queries for report exports scoped by owner_id."""

from __future__ import annotations

from typing import Any

from app.db import get_db
from app.models.transaction_model import serialize_transaction


def _build_export_where(
    owner_id: int,
    start_date: str,
    end_date: str,
    tx_type: str | None = None,
    category_id: int | None = None,
) -> tuple[str, list[Any]]:
    clauses = ["t.owner_id = ?", "t.date >= ?", "t.date <= ?"]
    params: list[Any] = [owner_id, start_date, end_date]

    if tx_type:
        clauses.append("t.type = ?")
        params.append(tx_type)
    if category_id is not None:
        clauses.append("t.category_id = ?")
        params.append(category_id)

    return " AND ".join(clauses), params


def count_export_transactions(
    owner_id: int,
    *,
    start_date: str,
    end_date: str,
    tx_type: str | None = None,
    category_id: int | None = None,
) -> int:
    """Count matching transactions before loading rows for CSV/PDF export."""
    where_sql, params = _build_export_where(
        owner_id, start_date, end_date, tx_type=tx_type, category_id=category_id
    )
    conn = get_db()
    row = conn.execute(
        f"SELECT COUNT(*) AS total FROM transactions t WHERE {where_sql}",
        params,
    ).fetchone()
    return int(row["total"]) if row else 0


def fetch_export_transactions(
    owner_id: int,
    *,
    start_date: str,
    end_date: str,
    tx_type: str | None = None,
    category_id: int | None = None,
) -> list[dict[str, Any]]:
    """Fetch matching transactions in deterministic descending date order."""
    where_sql, params = _build_export_where(
        owner_id, start_date, end_date, tx_type=tx_type, category_id=category_id
    )
    conn = get_db()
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
        ORDER BY t.date DESC, t.id DESC
        """,
        params,
    ).fetchall()
    return [
        serialized
        for r in rows
        if (serialized := serialize_transaction(r)) is not None
    ]
