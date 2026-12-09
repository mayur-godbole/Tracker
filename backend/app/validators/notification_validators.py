"""Validation helpers for notification listing query parameters."""

from __future__ import annotations

from typing import Any

from app.errors import BadRequestError

MAX_PAGE_SIZE = 100
_TRUTHY = {"true", "1", "yes"}
_FALSY = {"false", "0", "no"}


def _parse_int_param(raw: Any, field: str) -> int:
    try:
        return int(str(raw).strip())
    except (TypeError, ValueError) as exc:
        raise BadRequestError(
            f"Invalid integer parameter for '{field}'.",
            errors=[
                {
                    "field": field,
                    "code": "invalid_integer",
                    "message": f"{field} must be an integer.",
                }
            ],
        ) from exc


def validate_notification_list_query(args: Any) -> dict[str, Any]:
    """Validate page, page_size, and unread_only query parameters."""
    page = _parse_int_param(args.get("page", 1), "page")
    if page < 1:
        raise BadRequestError(
            "Invalid page parameter.",
            errors=[
                {
                    "field": "page",
                    "code": "invalid_range",
                    "message": "page must be at least 1.",
                }
            ],
        )

    page_size = _parse_int_param(args.get("page_size", 20), "page_size")
    if page_size < 1 or page_size > MAX_PAGE_SIZE:
        raise BadRequestError(
            f"page_size must be between 1 and {MAX_PAGE_SIZE}.",
            errors=[
                {
                    "field": "page_size",
                    "code": "invalid_range",
                    "message": f"page_size must be between 1 and {MAX_PAGE_SIZE}.",
                }
            ],
        )

    unread_only = False
    raw_unread = args.get("unread_only")
    if raw_unread not in (None, ""):
        cleaned = str(raw_unread).strip().lower()
        if cleaned in _TRUTHY:
            unread_only = True
        elif cleaned in _FALSY:
            unread_only = False
        else:
            raise BadRequestError(
                "Invalid unread_only parameter.",
                errors=[
                    {
                        "field": "unread_only",
                        "code": "invalid_boolean",
                        "message": "unread_only must be 'true' or 'false'.",
                    }
                ],
            )

    return {
        "page": page,
        "page_size": page_size,
        "unread_only": unread_only,
    }
