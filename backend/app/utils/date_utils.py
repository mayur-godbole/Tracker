"""UTC timestamp and strict ISO 8601 date helpers."""

from __future__ import annotations

import re
from datetime import date, datetime, timezone
from typing import Any

from app.errors import ValidationError

_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_ISO_MONTH_RE = re.compile(r"^\d{4}-\d{2}$")


def utc_now_iso() -> str:
    """Return current UTC timestamp formatted as YYYY-MM-DDTHH:MM:SSZ."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def utc_now_precise_iso() -> str:
    """Return current UTC timestamp with microseconds for sub-second token cutoffs."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def epoch_to_utc_iso(epoch_seconds: int | float) -> str:
    """Convert a Unix epoch timestamp to UTC ISO-8601 string."""
    return datetime.fromtimestamp(epoch_seconds, tz=timezone.utc).strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )


def parse_iso_date(raw_value: Any, field: str = "date") -> str:
    """Validate strict YYYY-MM-DD calendar date and return normalized string."""
    if not isinstance(raw_value, str) or not _ISO_DATE_RE.match(raw_value.strip()):
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "invalid_date",
                    "message": "Date must follow YYYY-MM-DD format.",
                }
            ]
        )
    cleaned = raw_value.strip()
    try:
        date.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "invalid_date",
                    "message": "Date is not a valid calendar date.",
                }
            ]
        ) from exc
    return cleaned


def parse_iso_month(raw_value: Any, field: str = "month") -> str:
    """Validate strict YYYY-MM month string."""
    if not isinstance(raw_value, str) or not _ISO_MONTH_RE.match(raw_value.strip()):
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "invalid_month",
                    "message": "Month must follow YYYY-MM format.",
                }
            ]
        )
    cleaned = raw_value.strip()
    try:
        date.fromisoformat(f"{cleaned}-01")
    except ValueError as exc:
        raise ValidationError(
            errors=[
                {
                    "field": field,
                    "code": "invalid_month",
                    "message": "Month is out of valid range.",
                }
            ]
        ) from exc
    return cleaned


def validate_date_range(
    raw_start: Any, raw_end: Any
) -> tuple[str | None, str | None]:
    """Validate optional start_date/end_date and verify start_date <= end_date."""
    start_date = (
        parse_iso_date(raw_start, field="start_date")
        if raw_start not in (None, "")
        else None
    )
    end_date = (
        parse_iso_date(raw_end, field="end_date")
        if raw_end not in (None, "")
        else None
    )
    if start_date and end_date and start_date > end_date:
        raise ValidationError(
            errors=[
                {
                    "field": "start_date",
                    "code": "invalid_date_range",
                    "message": "start_date cannot be later than end_date.",
                }
            ]
        )
    return start_date, end_date
