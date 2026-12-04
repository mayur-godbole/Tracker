"""Integration tests for M1-T3: SQLite schema, constraints, and indexes."""

from __future__ import annotations

import sqlite3

import pytest

from app import create_app
from app.db import init_db, open_connection

EXPECTED_TABLES = {
    "users",
    "categories",
    "transactions",
    "budgets",
    "savings_goals",
    "goal_contributions",
    "notifications",
    "password_resets",
    "token_blocklist",
}

EXPECTED_INDEXES = {
    "idx_tx_owner_date_id",
    "idx_tx_owner_type_date",
    "idx_tx_owner_cat_date",
    "idx_cat_owner_type_name",
    "idx_budgets_active_scope",
    "idx_goals_owner_status_date",
    "idx_goal_contrib_goal_date",
    "idx_notif_owner_read_created",
    "idx_notif_dedup",
    "idx_password_resets_expires",
    "idx_token_blocklist_expires",
}


def test_schema_creates_all_tables_and_indexes_idempotently(tmp_path):
    db_file = tmp_path / "schema_test.db"
    create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    init_db(str(db_file))

    conn = open_connection(str(db_file))
    try:
        tables = {
            row["name"]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
        }
        indexes = {
            row["name"]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
        }
        assert EXPECTED_TABLES.issubset(tables)
        assert EXPECTED_INDEXES.issubset(indexes)
    finally:
        conn.close()


def test_foreign_key_restrict_and_check_constraints(tmp_path):
    db_file = tmp_path / "constraints_test.db"
    create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    conn = open_connection(str(db_file))
    now = "2026-12-04T12:00:00Z"

    try:
        with conn:
            user_id = conn.execute(
                "INSERT INTO users (full_name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                ("Aarav Patel", "aarav@example.com", "hash", now, now),
            ).lastrowid

            cat_id = conn.execute(
                """
                INSERT INTO categories (owner_id, name, name_normalized, type, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (user_id, "Groceries", "groceries", "expense", now, now),
            ).lastrowid

            # Duplicate normalized category name for same owner/type must fail
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO categories (owner_id, name, name_normalized, type, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (user_id, "GROCERIES", "groceries", "expense", now, now),
                )

            # Reject amount_minor <= 0 via CHECK constraint
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO transactions (
                        owner_id, title, amount_minor, currency, type,
                        category_id, date, payment_method, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (user_id, "Zero item", 0, "INR", "expense", cat_id, "2026-12-04", "upi", now, now),
                )

            conn.execute(
                """
                INSERT INTO transactions (
                    owner_id, title, amount_minor, currency, type,
                    category_id, date, payment_method, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, "Milk", 5000, "INR", "expense", cat_id, "2026-12-04", "upi", now, now),
            )

            # Deleting referenced category must fail due to ON DELETE RESTRICT
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute("DELETE FROM categories WHERE id = ?", (cat_id,))
    finally:
        conn.close()


def test_budget_partial_unique_index_allows_archived_history(tmp_path):
    db_file = tmp_path / "budget_index_test.db"
    create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    conn = open_connection(str(db_file))
    now = "2026-12-04T12:00:00Z"

    try:
        with conn:
            user_id = conn.execute(
                "INSERT INTO users (full_name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                ("Aarav", "aarav2@example.com", "hash", now, now),
            ).lastrowid

            conn.execute(
                """
                INSERT INTO budgets (
                    owner_id, name, amount_minor, currency, month,
                    category_id, budget_scope, is_archived, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, "Dec Overall", 1000000, "INR", "2026-12", None, "overall", 0, now, now),
            )

            with pytest.raises(sqlite3.IntegrityError):
                conn.execute(
                    """
                    INSERT INTO budgets (
                        owner_id, name, amount_minor, currency, month,
                        category_id, budget_scope, is_archived, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (user_id, "Dup Overall", 1200000, "INR", "2026-12", None, "overall", 0, now, now),
                )

            conn.execute("UPDATE budgets SET is_archived = 1 WHERE owner_id = ?", (user_id,))
            conn.execute(
                """
                INSERT INTO budgets (
                    owner_id, name, amount_minor, currency, month,
                    category_id, budget_scope, is_archived, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, "Dec Overall v2", 1500000, "INR", "2026-12", None, "overall", 0, now, now),
            )
    finally:
        conn.close()


def test_init_db_cli_command(tmp_path):
    db_file = tmp_path / "cli_test.db"
    app = create_app("testing", config_overrides={"DATABASE_PATH": str(db_file)})
    runner = app.test_cli_runner()

    result = runner.invoke(args=["init-db"])
    assert result.exit_code == 0
    assert "Initialized SQLite database schema." in result.output
