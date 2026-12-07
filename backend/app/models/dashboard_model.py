"""Parameterized SQLite aggregation queries for dashboard summaries and charts."""

from __future__ import annotations

import sqlite3
from typing import Any

from app.db import get_db
from app.models.transaction_model import serialize_transaction


def fetch_period_totals(
    owner_id: int, start_date: str, end_date: str
) -> dict[str, int]:
    """Sum income, expenses, and transaction count for owner_id within inclusive dates."""
    conn = get_db()
    row = conn.execute(
        """
        SELECT
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS income_minor,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS expenses_minor,
            COUNT(*) AS transaction_count
        FROM transactions
        WHERE owner_id = ? AND date >= ? AND date <= ?
        """,
        (owner_id, start_date, end_date),
    ).fetchone()
    return {
        "income_minor": int(row["income_minor"]),
        "expenses_minor": int(row["expenses_minor"]),
        "transaction_count": int(row["transaction_count"]),
    }


def fetch_trends(
    owner_id: int, start_date: str, end_date: str, bucket: str
) -> list[sqlite3.Row]:
    """Aggregate income vs expense minor totals grouped by day (YYYY-MM-DD) or month (YYYY-MM)."""
    conn = get_db()
    period_expr = "t.date" if bucket == "daily" else "substr(t.date, 1, 7)"
    return conn.execute(
        f"""
        SELECT
            {period_expr} AS bucket,
            COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount_minor ELSE 0 END), 0) AS income_minor,
            COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor ELSE 0 END), 0) AS expenses_minor
        FROM transactions t
        WHERE t.owner_id = ? AND t.date >= ? AND t.date <= ?
        GROUP BY {period_expr}
        ORDER BY bucket ASC
        """,
        (owner_id, start_date, end_date),
    ).fetchall()


def fetch_category_breakdown(
    owner_id: int, start_date: str, end_date: str, tx_type: str
) -> list[sqlite3.Row]:
    """Aggregate totals per category for owner_id, date range, and type."""
    conn = get_db()
    return conn.execute(
        """
        SELECT
            c.id AS category_id,
            c.name AS category_name,
            c.icon AS category_icon,
            c.color AS category_color,
            COALESCE(SUM(t.amount_minor), 0) AS total_minor,
            COUNT(t.id) AS transaction_count
        FROM transactions t
        JOIN categories c ON c.id = t.category_id AND c.owner_id = t.owner_id
        WHERE t.owner_id = ? AND t.type = ? AND t.date >= ? AND t.date <= ?
        GROUP BY c.id, c.name, c.icon, c.color
        ORDER BY total_minor DESC, c.name ASC
        """,
        (owner_id, tx_type, start_date, end_date),
    ).fetchall()


def fetch_recent_transactions(owner_id: int, limit: int = 5) -> list[dict[str, Any]]:
    """Fetch recent transactions for dashboard overview."""
    conn = get_db()
    rows = conn.execute(
        """
        SELECT t.id, t.owner_id, t.title, t.amount_minor, t.currency, t.type,
               t.category_id, t.date, t.payment_method, t.description,
               t.created_at, t.updated_at,
               c.name AS category_name, c.icon AS category_icon,
               c.color AS category_color, c.type AS category_type
        FROM transactions t
        JOIN categories c ON c.id = t.category_id AND c.owner_id = t.owner_id
        WHERE t.owner_id = ?
        ORDER BY t.date DESC, t.id DESC
        LIMIT ?
        """,
        (owner_id, limit),
    ).fetchall()
    return [serialize_transaction(r) for r in rows if r is not None]
