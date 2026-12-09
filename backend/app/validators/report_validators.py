"""Validation helpers for reports and CSV/PDF export query parameters."""

from __future__ import annotations

from datetime import date
from typing import Any

from app.errors import BadRequestError, PayloadTooLargeError
from app.validators.dashboard_validators import (
    validate_category_breakdown_query,
    validate_dashboard_date_range,
    validate_trends_query,
)

MAX_EXPORT_DAYS = 366
MAX_EXPORT_ROWS = 10000
ALLOWED_EXPORT_TYPES = {"income", "expense"}


def validate_report_summary_query(args: Any) -> dict[str, str]:
    """Validate GET /reports/summary parameters using dashboard trend/range rules."""
    return validate_trends_query(args)


def validate_report_categories_query(args: Any) -> dict[str, str]:
    """Validate GET /reports/categories parameters."""
    return validate_category_breakdown_query(args)


def validate_export_query(args: Any) -> dict[str, Any]:
    """Validate export.csv / export.pdf filters and enforce 366-day max date span."""
    start_date, end_date = validate_dashboard_date_range(args)
    span_days = (
        date.fromisoformat(end_date) - date.fromisoformat(start_date)
    ).days + 1
    if span_days > MAX_EXPORT_DAYS:
        raise PayloadTooLargeError(
            f"Export date range cannot exceed {MAX_EXPORT_DAYS} days."
        )

    tx_type: str | None = None
    raw_type = args.get("type")
    if raw_type not in (None, ""):
        cleaned = str(raw_type).strip().lower()
        if cleaned not in ALLOWED_EXPORT_TYPES:
            raise BadRequestError(
                "Invalid type parameter.",
                errors=[
                    {
                        "field": "type",
                        "code": "invalid_enum",
                        "message": "type must be 'income' or 'expense'.",
                    }
                ],
            )
        tx_type = cleaned

    category_id: int | None = None
    raw_cat = args.get("category_id")
    if raw_cat not in (None, ""):
        try:
            cat_int = int(str(raw_cat).strip())
            if cat_int <= 0:
                raise ValueError
            category_id = cat_int
        except (TypeError, ValueError) as exc:
            raise BadRequestError(
                "Invalid category_id parameter.",
                errors=[
                    {
                        "field": "category_id",
                        "code": "invalid_id",
                        "message": "category_id must be a positive integer.",
                    }
                ],
            ) from exc

    return {
        "start_date": start_date,
        "end_date": end_date,
        "type": tx_type,
        "category_id": category_id,
    }
