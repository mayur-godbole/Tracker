"""SQLite repository helpers for user-owned categories."""

from __future__ import annotations

import sqlite3
from typing import Any

from app.db import get_db
from app.errors import ConflictError, NotFoundError
from app.utils.date_utils import utc_now_iso

DEFAULT_STARTER_CATEGORIES: tuple[tuple[str, str, str, str], ...] = (
    ("Salary", "income", "briefcase", "#16A34A"),
    ("Freelance", "income", "laptop", "#0EA5E9"),
    ("Other Income", "income", "wallet", "#14B8A6"),
    ("Groceries", "expense", "shopping-basket", "#E59A3A"),
    ("Dining", "expense", "utensils", "#F97316"),
    ("Transport", "expense", "car", "#3B82F6"),
    ("Utilities", "expense", "zap", "#EAB308"),
    ("Housing", "expense", "home", "#8B5CF6"),
    ("Health", "expense", "heart-pulse", "#EF4444"),
    ("Entertainment", "expense", "film", "#EC4899"),
    ("Shopping", "expense", "shopping-bag", "#6366F1"),
)


def serialize_category(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Convert a categories SQLite row into an API dictionary."""
    if row is None:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "type": row["type"],
        "icon": row["icon"],
        "color": row["color"],
        "is_archived": bool(row["is_archived"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def seed_default_categories(owner_id: int) -> None:
    """Seed user-owned starter income and expense categories idempotently."""
    conn = get_db()
    now = utc_now_iso()
    with conn:
        for name, cat_type, icon, color in DEFAULT_STARTER_CATEGORIES:
            conn.execute(
                """
                INSERT OR IGNORE INTO categories (
                    owner_id, name, name_normalized, type, icon, color,
                    is_archived, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (owner_id, name, name.strip().lower(), cat_type, icon, color, now, now),
            )


def list_categories(
    owner_id: int,
    *,
    cat_type: str | None = None,
    include_archived: bool = False,
) -> list[dict[str, Any]]:
    """List categories scoped strictly to owner_id."""
    conn = get_db()
    clauses = ["owner_id = ?"]
    params: list[Any] = [owner_id]

    if cat_type:
        clauses.append("type = ?")
        params.append(cat_type)
    if not include_archived:
        clauses.append("is_archived = 0")

    where_sql = " AND ".join(clauses)
    rows = conn.execute(
        f"""
        SELECT id, owner_id, name, type, icon, color, is_archived, created_at, updated_at
        FROM categories
        WHERE {where_sql}
        ORDER BY type ASC, name_normalized ASC, id ASC
        """,
        tuple(params),
    ).fetchall()
    return [serialize_category(r) for r in rows if r is not None]


def get_category_row(owner_id: int, category_id: int) -> sqlite3.Row | None:
    """Fetch a single category row owned by owner_id."""
    conn = get_db()
    return conn.execute(
        """
        SELECT id, owner_id, name, name_normalized, type, icon, color,
               is_archived, created_at, updated_at
        FROM categories
        WHERE id = ? AND owner_id = ?
        """,
        (category_id, owner_id),
    ).fetchone()


def create_category(
    owner_id: int,
    *,
    name: str,
    cat_type: str,
    icon: str,
    color: str,
) -> dict[str, Any]:
    """Create a category enforcing unique (owner_id, type, name_normalized)."""
    conn = get_db()
    now = utc_now_iso()
    try:
        with conn:
            cur = conn.execute(
                """
                INSERT INTO categories (
                    owner_id, name, name_normalized, type, icon, color,
                    is_archived, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (owner_id, name, name.strip().lower(), cat_type, icon, color, now, now),
            )
            cat_id = int(cur.lastrowid)
    except sqlite3.IntegrityError as exc:
        raise ConflictError(
            "A category with this name already exists for this type.",
            errors=[
                {
                    "field": "name",
                    "code": "duplicate_category",
                    "message": "A category with this name already exists for this type.",
                }
            ],
        ) from exc

    row = get_category_row(owner_id, cat_id)
    return serialize_category(row)  # type: ignore[return-value]


def update_category(
    owner_id: int, category_id: int, updates: dict[str, Any]
) -> dict[str, Any]:
    """Update category fields for owner_id; raise 404 if missing or 409 on conflict."""
    existing = get_category_row(owner_id, category_id)
    if existing is None:
        raise NotFoundError("Category not found.")

    set_clauses: list[str] = []
    params: list[Any] = []

    if "name" in updates:
        set_clauses.extend(["name = ?", "name_normalized = ?"])
        params.extend([updates["name"], updates["name"].strip().lower()])
    if "icon" in updates:
        set_clauses.append("icon = ?")
        params.append(updates["icon"])
    if "color" in updates:
        set_clauses.append("color = ?")
        params.append(updates["color"])
    if "is_archived" in updates:
        set_clauses.append("is_archived = ?")
        params.append(1 if updates["is_archived"] else 0)

    now = utc_now_iso()
    set_clauses.append("updated_at = ?")
    params.append(now)
    params.extend([category_id, owner_id])

    conn = get_db()
    try:
        with conn:
            conn.execute(
                f"UPDATE categories SET {', '.join(set_clauses)} WHERE id = ? AND owner_id = ?",
                tuple(params),
            )
    except sqlite3.IntegrityError as exc:
        raise ConflictError(
            "A category with this name already exists for this type.",
            errors=[
                {
                    "field": "name",
                    "code": "duplicate_category",
                    "message": "A category with this name already exists for this type.",
                }
            ],
        ) from exc

    updated = get_category_row(owner_id, category_id)
    return serialize_category(updated)  # type: ignore[return-value]


def is_category_referenced(owner_id: int, category_id: int) -> bool:
    """Return True if any transaction or budget owned by owner_id references this category."""
    conn = get_db()
    tx_ref = conn.execute(
        "SELECT 1 FROM transactions WHERE owner_id = ? AND category_id = ? LIMIT 1",
        (owner_id, category_id),
    ).fetchone()
    if tx_ref is not None:
        return True

    budget_ref = conn.execute(
        "SELECT 1 FROM budgets WHERE owner_id = ? AND category_id = ? LIMIT 1",
        (owner_id, category_id),
    ).fetchone()
    return budget_ref is not None


def delete_category(owner_id: int, category_id: int) -> None:
    """Delete an unreferenced category or raise 404 / 409."""
    existing = get_category_row(owner_id, category_id)
    if existing is None:
        raise NotFoundError("Category not found.")

    if is_category_referenced(owner_id, category_id):
        raise ConflictError(
            "Cannot delete a category referenced by transactions or budgets. Archive it instead."
        )

    conn = get_db()
    try:
        with conn:
            cur = conn.execute(
                "DELETE FROM categories WHERE id = ? AND owner_id = ?",
                (category_id, owner_id),
            )
            if cur.rowcount == 0:
                raise NotFoundError("Category not found.")
    except sqlite3.IntegrityError as exc:
        raise ConflictError(
            "Cannot delete a category referenced by transactions or budgets. Archive it instead."
        ) from exc
