"""Operational health endpoint (FR-14)."""

from __future__ import annotations

import sqlite3

from flask import Blueprint, current_app

from app.db import ping_db
from app.errors import ServiceUnavailableError
from app.utils.response import success_response

health_bp = Blueprint("health", __name__, url_prefix="/api/v1")


@health_bp.get("/health")
def health_check():
    """Confirm API and SQLite availability without exposing secrets or file paths."""
    try:
        ok = ping_db()
    except sqlite3.Error:
        current_app.logger.exception("Health check database ping failed.")
        raise ServiceUnavailableError("Database dependency unavailable.")

    if not ok:
        raise ServiceUnavailableError("Database dependency unavailable.")

    return success_response("Service is healthy.", data={"status": "ok"})
