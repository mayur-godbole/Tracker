"""Standardized API JSON envelope and pagination metadata helpers."""

from __future__ import annotations

import math
from typing import Any

from flask import Response, jsonify


def success_response(
    message: str,
    data: Any = None,
    meta: dict[str, Any] | None = None,
    status_code: int = 200,
) -> tuple[Response, int]:
    """Build a standard success JSON envelope matching API_DOCUMENTATION.md."""
    payload = {
        "success": True,
        "message": message,
        "data": data,
        "meta": meta,
    }
    return jsonify(payload), status_code


def error_response(
    message: str,
    status_code: int = 400,
    errors: list[dict[str, Any]] | None = None,
) -> tuple[Response, int]:
    """Build a standard error JSON envelope matching API_DOCUMENTATION.md."""
    payload = {
        "success": False,
        "message": message,
        "errors": errors if errors is not None else [],
        "data": None,
    }
    return jsonify(payload), status_code


def pagination_meta(page: int, page_size: int, total_items: int) -> dict[str, Any]:
    """Compute pagination metadata with total_pages >= 0."""
    total_pages = math.ceil(total_items / page_size) if total_items > 0 else 0
    return {
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total_items,
            "total_pages": total_pages,
        }
    }
