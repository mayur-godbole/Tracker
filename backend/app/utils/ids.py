"""ID parsing helpers returning 404 on invalid resource identifiers."""

from __future__ import annotations

from app.errors import NotFoundError


def parse_positive_int_id(raw_id: str | int, resource_name: str = "Resource") -> int:
    """Parse a positive integer ID or raise 404 NotFoundError to avoid ID leaks."""
    if isinstance(raw_id, bool):
        raise NotFoundError(f"{resource_name} not found.")
    try:
        value = int(str(raw_id).strip())
    except (TypeError, ValueError) as exc:
        raise NotFoundError(f"{resource_name} not found.") from exc
    if value <= 0:
        raise NotFoundError(f"{resource_name} not found.")
    return value
