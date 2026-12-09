"""Validation helpers for savings goals CRUD, listing, and contributions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.errors import BadRequestError, ValidationError
from app.utils.date_utils import parse_iso_date
from app.utils.money import parse_amount_to_minor

ALLOWED_GOAL_STATUSES = {"active", "completed", "archived"}
ALLOWED_CONTRIBUTION_TYPES = {"deposit", "withdrawal"}
MAX_PAGE_SIZE = 100


def _require_dict(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise BadRequestError("Request body must be a JSON object.")
    return payload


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


def validate_goal_list_query(args: Any) -> dict[str, Any]:
    """Validate optional status, page, and page_size parameters for GET /savings-goals."""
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

    status: str | None = None
    raw_status = args.get("status")
    if raw_status not in (None, "", "all"):
        cleaned = str(raw_status).strip().lower()
        if cleaned not in ALLOWED_GOAL_STATUSES:
            raise BadRequestError(
                "Invalid status parameter.",
                errors=[
                    {
                        "field": "status",
                        "code": "invalid_enum",
                        "message": "status must be 'active', 'completed', or 'archived'.",
                    }
                ],
            )
        status = cleaned

    return {"page": page, "page_size": page_size, "status": status}


def validate_create_goal_payload(payload: Any, currency: str) -> dict[str, Any]:
    """Validate POST /savings-goals payload."""
    data = _require_dict(payload)
    errors: list[dict[str, Any]] = []

    raw_title = data.get("title")
    title = ""
    if not isinstance(raw_title, str) or len(raw_title.strip()) < 2:
        errors.append(
            {
                "field": "title",
                "code": "invalid_length",
                "message": "Goal title must be at least 2 characters.",
            }
        )
    else:
        title = raw_title.strip()
        if len(title) > 80:
            errors.append(
                {
                    "field": "title",
                    "code": "invalid_length",
                    "message": "Goal title cannot exceed 80 characters.",
                }
            )

    target_amount_minor = 0
    try:
        target_amount_minor = parse_amount_to_minor(
            data.get("target_amount"), currency=currency, field="target_amount"
        )
    except ValidationError as exc:
        errors.extend(exc.errors)

    target_date = ""
    try:
        target_date = parse_iso_date(data.get("target_date"), field="target_date")
    except ValidationError as exc:
        errors.extend(exc.errors)

    description = ""
    raw_desc = data.get("description")
    if raw_desc is not None:
        if not isinstance(raw_desc, str):
            errors.append(
                {
                    "field": "description",
                    "code": "invalid_type",
                    "message": "Description must be text.",
                }
            )
        else:
            description = raw_desc.strip()
            if len(description) > 500:
                errors.append(
                    {
                        "field": "description",
                        "code": "invalid_length",
                        "message": "Description cannot exceed 500 characters.",
                    }
                )

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {
        "title": title,
        "target_amount_minor": target_amount_minor,
        "target_date": target_date,
        "description": description,
    }


def validate_update_goal_payload(payload: Any, currency: str) -> dict[str, Any]:
    """Validate partial PATCH /savings-goals/{id} payload."""
    data = _require_dict(payload)
    allowed = {"title", "target_amount", "target_date", "description", "status"}
    updates: dict[str, Any] = {}
    errors: list[dict[str, Any]] = []

    if "title" in data:
        raw_title = data.get("title")
        if not isinstance(raw_title, str) or len(raw_title.strip()) < 2:
            errors.append(
                {
                    "field": "title",
                    "code": "invalid_length",
                    "message": "Goal title must be at least 2 characters.",
                }
            )
        else:
            title = raw_title.strip()
            if len(title) > 80:
                errors.append(
                    {
                        "field": "title",
                        "code": "invalid_length",
                        "message": "Goal title cannot exceed 80 characters.",
                    }
                )
            else:
                updates["title"] = title

    if "target_amount" in data:
        try:
            updates["target_amount_minor"] = parse_amount_to_minor(
                data.get("target_amount"), currency=currency, field="target_amount"
            )
        except ValidationError as exc:
            errors.extend(exc.errors)

    if "target_date" in data:
        try:
            updates["target_date"] = parse_iso_date(
                data.get("target_date"), field="target_date"
            )
        except ValidationError as exc:
            errors.extend(exc.errors)

    if "description" in data:
        raw_desc = data.get("description")
        if raw_desc is None:
            updates["description"] = ""
        elif not isinstance(raw_desc, str):
            errors.append(
                {
                    "field": "description",
                    "code": "invalid_type",
                    "message": "Description must be text.",
                }
            )
        else:
            desc = raw_desc.strip()
            if len(desc) > 500:
                errors.append(
                    {
                        "field": "description",
                        "code": "invalid_length",
                        "message": "Description cannot exceed 500 characters.",
                    }
                )
            else:
                updates["description"] = desc

    if "status" in data:
        raw_status = str(data.get("status") or "").strip().lower()
        if raw_status not in ALLOWED_GOAL_STATUSES:
            errors.append(
                {
                    "field": "status",
                    "code": "invalid_enum",
                    "message": "status must be 'active', 'completed', or 'archived'.",
                }
            )
        else:
            updates["status"] = raw_status

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    if not any(k in data for k in allowed):
        raise BadRequestError("No valid updatable savings goal fields provided.")

    return updates


def validate_contribution_payload(payload: Any, currency: str) -> dict[str, Any]:
    """Validate POST /savings-goals/{id}/contributions payload."""
    data = _require_dict(payload)
    errors: list[dict[str, Any]] = []

    amount_minor = 0
    try:
        amount_minor = parse_amount_to_minor(
            data.get("amount"), currency=currency, field="amount"
        )
    except ValidationError as exc:
        errors.extend(exc.errors)

    contrib_type = str(data.get("type") or "deposit").strip().lower()
    if contrib_type not in ALLOWED_CONTRIBUTION_TYPES:
        errors.append(
            {
                "field": "type",
                "code": "invalid_enum",
                "message": "Contribution type must be 'deposit' or 'withdrawal'.",
            }
        )

    raw_date = data.get("date")
    if raw_date in (None, ""):
        contrib_date = datetime.now(timezone.utc).date().isoformat()
    else:
        try:
            contrib_date = parse_iso_date(raw_date, field="date")
        except ValidationError as exc:
            errors.extend(exc.errors)
            contrib_date = ""

    note = ""
    raw_note = data.get("note")
    if raw_note is not None:
        if not isinstance(raw_note, str):
            errors.append(
                {
                    "field": "note",
                    "code": "invalid_type",
                    "message": "Note must be text.",
                }
            )
        else:
            note = raw_note.strip()
            if len(note) > 250:
                errors.append(
                    {
                        "field": "note",
                        "code": "invalid_length",
                        "message": "Note cannot exceed 250 characters.",
                    }
                )

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {
        "amount_minor": amount_minor,
        "type": contrib_type,
        "date": contrib_date,
        "note": note,
    }
