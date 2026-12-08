"""Shared business logic service for transactions, income, and expenses."""

from __future__ import annotations

from typing import Any

from app.errors import NotFoundError, UnauthorizedError, ValidationError
from app.models import category_model, transaction_model, user_model
from app.services import budget_service
from app.utils.ids import parse_positive_int_id
from app.utils.money import format_minor_to_decimal
from app.utils.response import pagination_meta
from app.validators.transaction_validators import (
    validate_create_transaction_payload,
    validate_transaction_list_query,
    validate_update_transaction_payload,
)


def _get_user_currency(owner_id: int) -> str:
    user = user_model.get_by_id(owner_id)
    if user is None:
        raise UnauthorizedError("Authentication required.")
    return str(user["currency"])


def _verify_category_for_transaction(
    owner_id: int,
    category_id: int,
    tx_type: str,
    *,
    require_active: bool,
) -> None:
    cat = category_model.get_category_row(owner_id, category_id)
    if cat is None:
        raise NotFoundError("Category not found.")
    if require_active and bool(cat["is_archived"]):
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "category_id",
                    "code": "archived_category",
                    "message": "Archived categories cannot be assigned to new transactions.",
                }
            ],
        )
    if cat["type"] != tx_type:
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "category_id",
                    "code": "category_type_mismatch",
                    "message": f"Selected category is for '{cat['type']}', not '{tx_type}'.",
                }
            ],
        )


def list_transactions(
    owner_id: int, args: Any, *, forced_type: str | None = None
) -> tuple[dict[str, Any], dict[str, Any]]:
    filters = validate_transaction_list_query(args, forced_type=forced_type)
    items, total_items, total_minor = transaction_model.list_transactions(
        owner_id, filters
    )
    meta = pagination_meta(filters["page"], filters["page_size"], total_items)

    data: dict[str, Any] = {"items": items}
    if forced_type is not None:
        currency = _get_user_currency(owner_id)
        data["summary"] = {
            "type": forced_type,
            "total_minor": total_minor,
            "total": format_minor_to_decimal(total_minor, currency),
            "currency": currency,
        }
    return data, meta


def get_transaction(owner_id: int, raw_transaction_id: str) -> dict[str, Any]:
    tx_id = parse_positive_int_id(raw_transaction_id, "Transaction")
    row = transaction_model.get_transaction_row(owner_id, tx_id)
    if row is None:
        raise NotFoundError("Transaction not found.")
    return transaction_model.serialize_transaction(row)  # type: ignore[return-value]


def create_transaction(
    owner_id: int, payload: Any, *, forced_type: str | None = None
) -> dict[str, Any]:
    currency = _get_user_currency(owner_id)
    cleaned = validate_create_transaction_payload(
        payload, currency=currency, forced_type=forced_type
    )
    _verify_category_for_transaction(
        owner_id,
        cleaned["category_id"],
        cleaned["type"],
        require_active=True,
    )
    created = transaction_model.create_transaction(owner_id, cleaned)
    if created["type"] == "expense":
        budget_service.evaluate_budgets_for_transaction(
            owner_id, created["date"], category_id=int(created["category_id"])
        )
    return created


def update_transaction(
    owner_id: int, raw_transaction_id: str, payload: Any
) -> dict[str, Any]:
    tx_id = parse_positive_int_id(raw_transaction_id, "Transaction")
    existing = transaction_model.get_transaction_row(owner_id, tx_id)
    if existing is None:
        raise NotFoundError("Transaction not found.")

    updates = validate_update_transaction_payload(
        payload, currency=str(existing["currency"])
    )
    effective_type = updates.get("type", existing["type"])
    effective_cat_id = updates.get("category_id", existing["category_id"])
    category_changed = "category_id" in updates and effective_cat_id != existing["category_id"]

    if "type" in updates or "category_id" in updates:
        _verify_category_for_transaction(
            owner_id,
            int(effective_cat_id),
            str(effective_type),
            require_active=category_changed,
        )

    updated = transaction_model.update_transaction(owner_id, tx_id, updates)
    if updated["type"] == "expense":
        budget_service.evaluate_budgets_for_transaction(
            owner_id, updated["date"], category_id=int(updated["category_id"])
        )
    return updated


def delete_transaction(owner_id: int, raw_transaction_id: str) -> None:
    tx_id = parse_positive_int_id(raw_transaction_id, "Transaction")
    existing = transaction_model.get_transaction_row(owner_id, tx_id)
    if existing is None:
        raise NotFoundError("Transaction not found.")
    transaction_model.delete_transaction(owner_id, tx_id)
    if existing["type"] == "expense":
        budget_service.evaluate_budgets_for_transaction(
            owner_id,
            str(existing["date"]),
            category_id=int(existing["category_id"]),
        )
