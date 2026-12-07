"""Validation helpers for dashboard summary, trends, and category breakdown queries."""

from __future__ import annotations

import calendar
from datetime import date, datetime, timezone
from typing import Any

from app.errors import BadRequestError
from app.utils.date_utils import validate_date_range

ALLOWED_TREND_PERIODS = {"daily", "monthly", "auto"}
ALLOWED_BREAKDOWN_TYPES = {"income", "expense"}


def current_month_bounds() -> tuple[str, str]:
    """Return (YYYY-MM-01, YYYY-MM-last_day) in UTC."""
    today = datetime.now(timezone.utc).date()
    last_day = calendar.monthrange(today.year, today.month)[1]
    return (
        f"{today.year:04d}-{today.month:02d}-01",
        f"{today.year:04d}-{today.month:02d}-{last_day:02d}",
    )


def validate_dashboard_date_range(args: Any) -> tuple[str, str]:
    """Validate optional start_date/end_date, defaulting to the current UTC month."""
    raw_start = args.get("start_date")
    raw_end = args.get("end_date")

    if not raw_start and not raw_end:
        return current_month_bounds()

    start_date, end_date = validate_date_range(raw_start, raw_end)
    _, default_end = current_month_bounds()
    resolved_start = start_date or "1970-01-01"
    resolved_end = end_date or default_end

    if resolved_start > resolved_end:
        validate_date_range(resolved_start, resolved_end)

    return resolved_start, resolved_end


def validate_trends_query(args: Any) -> dict[str, str]:
    """Validate GET /dashboard/trends parameters."""
    period = (args.get("period") or "auto").strip().lower()
    if period not in ALLOWED_TREND_PERIODS:
        raise BadRequestError(
            "Invalid period parameter.",
            errors=[
                {
                    "field": "period",
                    "code": "invalid_enum",
                    "message": "period must be 'daily', 'monthly', or 'auto'.",
                }
            ],
        )

    raw_year = args.get("year")
    raw_month = args.get("month")
    if raw_year and not args.get("start_date") and not args.get("end_date"):
        try:
            year_int = int(str(raw_year).strip())
            if year_int < 1970 or year_int > 2100:
                raise ValueError
        except ValueError as exc:
            raise BadRequestError("Invalid year parameter.") from exc

        if raw_month:
            try:
                month_int = int(str(raw_month).strip())
                last_day = calendar.monthrange(year_int, month_int)[1]
            except (ValueError, calendar.IllegalMonthError) as exc:
                raise BadRequestError("Invalid month parameter.") from exc
            start_date = f"{year_int:04d}-{month_int:02d}-01"
            end_date = f"{year_int:04d}-{month_int:02d}-{last_day:02d}"
        else:
            start_date = f"{year_int:04d}-01-01"
            end_date = f"{year_int:04d}-12-31"
    else:
        start_date, end_date = validate_dashboard_date_range(args)

    if period == "auto":
        span_days = (
            date.fromisoformat(end_date) - date.fromisoformat(start_date)
        ).days + 1
        bucket = "daily" if span_days <= 45 else "monthly"
    else:
        bucket = period

    return {"start_date": start_date, "end_date": end_date, "bucket": bucket}


def validate_category_breakdown_query(args: Any) -> dict[str, str]:
    """Validate GET /dashboard/category-breakdown parameters."""
    start_date, end_date = validate_dashboard_date_range(args)
    tx_type = (args.get("type") or "expense").strip().lower()
    if tx_type not in ALLOWED_BREAKDOWN_TYPES:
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
    return {"start_date": start_date, "end_date": end_date, "type": tx_type}
