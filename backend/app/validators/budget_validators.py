"""Validation helpers for monthly budget CRUD and list query parameters."""

from __future__ import annotations

from typing import Any

from app.errors import BadRequestError, ValidationError
from app.utils.date_utils import parse_iso_month
from app.utils.money import parse_amount_to_minor

DEFAULT_ALERT_THRESHOLDS = [80, 100]
_TRUTHY = {"true", "1", "yes"}
_FALSY = {"false", "0", "no"}


def _require_dict(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise BadRequestError("Request body must be a JSON object.")
    return payload


def _parse_thresholds(raw_thresholds: Any) -> list[int]:
    if raw_thresholds is None:
        return list(DEFAULT_ALERT_THRESHOLDS)
    if not isinstance(raw_thresholds, list) or len(raw_thresholds) == 0:
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "alert_thresholds",
                    "code": "invalid_thresholds",
                    "message": "alert_thresholds must be a non-empty list of integers between 1 and 100.",
                }
            ],
        )

    parsed: list[int] = []
    seen: set[int] = set()
    for item in raw_thresholds:
        if isinstance(item, bool) or not isinstance(item, int) or item < 1 or item > 100:
            raise ValidationError(
                "Validation failed.",
                errors=[
                    {
                        "field": "alert_thresholds",
                        "code": "invalid_thresholds",
                        "message": "Each alert threshold must be an integer between 1 and 100.",
                    }
                ],
            )
        if item in seen:
            raise ValidationError(
                "Validation failed.",
                errors=[
                    {
                        "field": "alert_thresholds",
                        "code": "duplicate_thresholds",
                        "message": "alert_thresholds must not contain duplicate values.",
                    }
                ],
            )
        seen.add(item)
        parsed.append(item)

    return sorted(parsed)


def _parse_optional_category_id(raw_cat_id: Any) -> int | None:
    if raw_cat_id in (None, ""):
        return None
    if isinstance(raw_cat_id, bool):
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "category_id",
                    "code": "invalid_id",
                    "message": "Category ID must be a positive integer.",
                }
            ],
        )
    try:
        cat_id = int(str(raw_cat_id).strip())
        if cat_id <= 0:
            raise ValueError
        return cat_id
    except (TypeError, ValueError) as exc:
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "category_id",
                    "code": "invalid_id",
                    "message": "Category ID must be a positive integer.",
                }
            ],
        ) from exc


def validate_budget_list_query(args: Any) -> dict[str, Any]:
    """Validate optional month and is_archived filters for GET /budgets."""
    month: str | None = None
    raw_month = args.get("month")
    if raw_month not in (None, ""):
        month = parse_iso_month(raw_month, field="month")

    is_archived: bool | None = False
    raw_archived = args.get("is_archived")
    if raw_archived not in (None, ""):
        cleaned = str(raw_archived).strip().lower()
        if cleaned == "all":
            is_archived = None
        elif cleaned in _TRUTHY:
            is_archived = True
        elif cleaned in _FALSY:
            is_archived = False
        else:
            raise BadRequestError(
                "Invalid is_archived parameter.",
                errors=[
                    {
                        "field": "is_archived",
                        "code": "invalid_boolean",
                        "message": "is_archived must be 'true', 'false', or 'all'.",
                    }
                ],
            )

    return {"month": month, "is_archived": is_archived}


def validate_create_budget_payload(payload: Any, currency: str) -> dict[str, Any]:
    """Validate POST /budgets payload and convert amount to integer minor units."""
    data = _require_dict(payload)
    errors: list[dict[str, Any]] = []

    raw_name = data.get("name")
    name = ""
    if not isinstance(raw_name, str) or not raw_name.strip():
        errors.append(
            {
                "field": "name",
                "code": "required",
                "message": "Budget name is required.",
            }
        )
    else:
        name = raw_name.strip()
        if len(name) > 80:
            errors.append(
                {
                    "field": "name",
                    "code": "invalid_length",
                    "message": "Budget name cannot exceed 80 characters.",
                }
            )

    amount_minor = 0
    try:
        amount_minor = parse_amount_to_minor(
            data.get("amount"), currency=currency, field="amount"
        )
    except ValidationError as exc:
        errors.extend(exc.errors)

    month = ""
    try:
        month = parse_iso_month(data.get("month"), field="month")
    except ValidationError as exc:
        errors.extend(exc.errors)

    category_id: int | None = None
    try:
        category_id = _parse_optional_category_id(data.get("category_id"))
    except ValidationError as exc:
        errors.extend(exc.errors)

    thresholds = list(DEFAULT_ALERT_THRESHOLDS)
    if "alert_thresholds" in data:
        try:
            thresholds = _parse_thresholds(data.get("alert_thresholds"))
        except ValidationError as exc:
            errors.extend(exc.errors)

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {
        "name": name,
        "amount_minor": amount_minor,
        "month": month,
        "category_id": category_id,
        "alert_thresholds": thresholds,
    }


def validate_update_budget_payload(payload: Any, currency: str) -> dict[str, Any]:
    """Validate partial PATCH /budgets/{id} payload."""
    data = _require_dict(payload)
    allowed = {"name", "amount", "alert_thresholds", "is_archived"}
    updates: dict[str, Any] = {}
    errors: list[dict[str, Any]] = []

    if "name" in data:
        raw_name = data.get("name")
        if not isinstance(raw_name, str) or not raw_name.strip():
            errors.append(
                {
                    "field": "name",
                    "code": "required",
                    "message": "Budget name cannot be empty.",
                }
            )
        else:
            name = raw_name.strip()
            if len(name) > 80:
                errors.append(
                    {
                        "field": "name",
                        "code": "invalid_length",
                        "message": "Budget name cannot exceed 80 characters.",
                    }
                )
            else:
                updates["name"] = name

    if "amount" in data:
        try:
            updates["amount_minor"] = parse_amount_to_minor(
                data.get("amount"), currency=currency, field="amount"
            )
        except ValidationError as exc:
            errors.extend(exc.errors)

    if "alert_thresholds" in data:
        try:
            updates["alert_thresholds"] = _parse_thresholds(
                data.get("alert_thresholds")
            )
        except ValidationError as exc:
            errors.extend(exc.errors)

    if "is_archived" in data:
        raw_arch = data.get("is_archived")
        if not isinstance(raw_arch, bool):
            errors.append(
                {
                    "field": "is_archived",
                    "code": "invalid_type",
                    "message": "is_archived must be a boolean.",
                }
            )
        else:
            updates["is_archived"] = 1 if raw_arch else 0

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    if not any(k in data for k in allowed):
        raise BadRequestError("No valid updatable budget fields provided.")

    return updates
