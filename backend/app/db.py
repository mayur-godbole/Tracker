"""SQLite3 database connection, schema initialization, and health helpers."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import click
from flask import Flask, current_app, g
from flask.cli import with_appcontext

SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"


def open_connection(database_path: str) -> sqlite3.Connection:
    """Open a configured sqlite3 connection with FK enforcement and WAL mode."""
    if database_path != ":memory:":
        Path(database_path).parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(database_path, timeout=5.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    if database_path != ":memory:":
        conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def get_db() -> sqlite3.Connection:
    """Return the request-scoped SQLite connection, opening it if needed."""
    if "db" not in g:
        g.db = open_connection(current_app.config["DATABASE_PATH"])
    return g.db


def close_db(_exc: BaseException | None = None) -> None:
    """Close the request-scoped SQLite connection at teardown."""
    db = g.pop("db", None)
    if db is not None:
        db.close()


def ping_db() -> bool:
    """Verify database responsiveness with a lightweight SELECT 1 query."""
    conn = get_db()
    row = conn.execute("SELECT 1 AS ok").fetchone()
    return bool(row and row["ok"] == 1)


def init_db(database_path: str | None = None) -> None:
    """Apply schema.sql idempotently to the configured SQLite database."""
    target_path = database_path or current_app.config["DATABASE_PATH"]
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    conn = open_connection(target_path)
    try:
        conn.executescript(schema_sql)
        conn.execute("PRAGMA foreign_keys = ON;")
    finally:
        conn.close()


@click.command("init-db")
@with_appcontext
def init_db_command() -> None:
    """Initialize SQLite tables and indexes."""
    init_db()
    click.echo("Initialized SQLite database schema.")


def init_app_db(app: Flask) -> None:
    """Register database teardown hook, CLI command, and ensure schema exists."""
    app.teardown_appcontext(close_db)
    app.cli.add_command(init_db_command)
    init_db(app.config["DATABASE_PATH"])
