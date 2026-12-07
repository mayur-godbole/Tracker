"""Validation helpers for category payloads and query filters."""

from __future__ import annotations

import re
from typing import Any

from app.errors import BadRequestError, ValidationError

ALLOWED_CATEGORY_TYPES = {"income", "expense"}
ALLOWED_CATEGORY_ICONS = {
    "wallet",
    "briefcase",
    "laptop",
    "trending-up",
    "gift",
    "shopping-basket",
    "utensils",
    "car",
    "home",
    "zap",
    "heart-pulse",
    "film",
    "shopping-bag",
    "book-open",
    "plane",
    "repeat",
    "tag",
    "piggy-bank",
}
_HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")


def _require_dict(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise BadRequestError("Request body must be a JSON object.")
    return payload


def validate_category_list_query(args: Any) -> dict[str, Any]:
    """Validate GET /categories query parameters."""
    cat_type = args.get("type")
    if cat_type is not None and cat_type != "":
        if cat_type not in ALLOWED_CATEGORY_TYPES:
            raise BadRequestError(
                "Invalid category type filter.",
                errors=[
                    {
                        "field": "type",
                        "code": "invalid_enum",
                        "message": "Type must be 'income' or 'expense'.",
                    }
                ],
            )
    else:
        cat_type = None

    raw_archived = (args.get("include_archived") or "false").strip().lower()
    if raw_archived not in {"true", "false", "1", "0"}:
        raise BadRequestError(
            "Invalid include_archived filter.",
            errors=[
                {
                    "field": "include_archived",
                    "code": "invalid_boolean",
                    "message": "include_archived must be true or false.",
                }
            ],
        )
    include_archived = raw_archived in {"true", "1"}
    return {"type": cat_type, "include_archived": include_archived}


def validate_create_category_payload(payload: Any) -> dict[str, str]:
    """Validate POST /categories payload."""
    data = _require_dict(payload)
    errors: list[dict[str, str]] = []

    raw_name = data.get("name")
    name = raw_name.strip() if isinstance(raw_name, str) else ""
    if len(name) < 2 or len(name) > 40:
        errors.append(
            {
                "field": "name",
                "code": "invalid_length",
                "message": "Category name must be between 2 and 40 characters.",
            }
        )

    cat_type = data.get("type")
    if cat_type not in ALLOWED_CATEGORY_TYPES:
        errors.append(
            {
                "field": "type",
                "code": "invalid_enum",
                "message": "Category type must be 'income' or 'expense'.",
            }
        )

    raw_icon = data.get("icon", "tag")
    icon = raw_icon.strip() if isinstance(raw_icon, str) else ""
    if icon not in ALLOWED_CATEGORY_ICONS:
        errors.append(
            {
                "field": "icon",
                "code": "invalid_icon",
                "message": "Select an approved category icon.",
            }
        )

    raw_color = data.get("color", "#64748B")
    color = raw_color.strip() if isinstance(raw_color, str) else ""
    if not _HEX_COLOR_RE.match(color):
        errors.append(
            {
                "field": "color",
                "code": "invalid_color",
                "message": "Color must be a 6-digit hex code like #E59A3A.",
            }
        )

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    return {
        "name": name,
        "type": str(cat_type),
        "icon": icon,
        "color": color.upper(),
    }


def validate_update_category_payload(payload: Any) -> dict[str, Any]:
    """Validate PATCH /categories/{id} payload."""
    data = _require_dict(payload)
    allowed = {"name", "icon", "color", "is_archived"}
    updates: dict[str, Any] = {}
    errors: list[dict[str, str]] = []

    if "name" in data:
        raw_name = data.get("name")
        name = raw_name.strip() if isinstance(raw_name, str) else ""
        if len(name) < 2 or len(name) > 40:
            errors.append(
                {
                    "field": "name",
                    "code": "invalid_length",
                    "message": "Category name must be between 2 and 40 characters.",
                }
            )
        else:
            updates["name"] = name

    if "icon" in data:
        raw_icon = data.get("icon")
        icon = raw_icon.strip() if isinstance(raw_icon, str) else ""
        if icon not in ALLOWED_CATEGORY_ICONS:
            errors.append(
                {
                    "field": "icon",
                    "code": "invalid_icon",
                    "message": "Select an approved category icon.",
                }
            )
        else:
            updates["icon"] = icon

    if "color" in data:
        raw_color = data.get("color")
        color = raw_color.strip() if isinstance(raw_color, str) else ""
        if not _HEX_COLOR_RE.match(color):
            errors.append(
                {
                    "field": "color",
                    "code": "invalid_color",
                    "message": "Color must be a 6-digit hex code like #E59A3A.",
                }
            )
        else:
            updates["color"] = color.upper()

    if "is_archived" in data:
        val = data.get("is_archived")
        if not isinstance(val, bool):
            errors.append(
                {
                    "field": "is_archived",
                    "code": "invalid_boolean",
                    "message": "is_archived must be a boolean.",
                }
            )
        else:
            updates["is_archived"] = val

    if errors:
        raise ValidationError("Validation failed.", errors=errors)

    if not any(k in data for k in allowed):
        raise BadRequestError("No valid updatable category fields provided.")

    return updates
