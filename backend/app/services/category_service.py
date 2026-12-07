"""Category business logic service."""

from __future__ import annotations

from typing import Any

from app.errors import NotFoundError
from app.models import category_model
from app.utils.ids import parse_positive_int_id
from app.validators.category_validators import (
    validate_category_list_query,
    validate_create_category_payload,
    validate_update_category_payload,
)


def list_categories(owner_id: int, args: Any) -> list[dict[str, Any]]:
    filters = validate_category_list_query(args)
    return category_model.list_categories(
        owner_id,
        cat_type=filters["type"],
        include_archived=filters["include_archived"],
    )


def get_category(owner_id: int, raw_category_id: str) -> dict[str, Any]:
    cat_id = parse_positive_int_id(raw_category_id, "Category")
    row = category_model.get_category_row(owner_id, cat_id)
    if row is None:
        raise NotFoundError("Category not found.")
    return category_model.serialize_category(row)  # type: ignore[return-value]


def create_category(owner_id: int, payload: Any) -> dict[str, Any]:
    cleaned = validate_create_category_payload(payload)
    return category_model.create_category(
        owner_id,
        name=cleaned["name"],
        cat_type=cleaned["type"],
        icon=cleaned["icon"],
        color=cleaned["color"],
    )


def update_category(
    owner_id: int, raw_category_id: str, payload: Any
) -> dict[str, Any]:
    cat_id = parse_positive_int_id(raw_category_id, "Category")
    updates = validate_update_category_payload(payload)
    return category_model.update_category(owner_id, cat_id, updates)


def delete_category(owner_id: int, raw_category_id: str) -> None:
    cat_id = parse_positive_int_id(raw_category_id, "Category")
    category_model.delete_category(owner_id, cat_id)
