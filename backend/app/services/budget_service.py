"""Monthly budget CRUD, utilisation math, and deduplicated threshold alerts."""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from app.errors import NotFoundError, UnauthorizedError, ValidationError
from app.models import budget_model, category_model, user_model
from app.services import notification_service
from app.utils.ids import parse_positive_int_id
from app.utils.money import format_minor_to_decimal
from app.validators.budget_validators import (
    validate_budget_list_query,
    validate_create_budget_payload,
    validate_update_budget_payload,
)


def _get_user_currency(owner_id: int) -> str:
    user = user_model.get_by_id(owner_id)
    if user is None:
        raise UnauthorizedError("Authentication required.")
    return str(user["currency"])


def _verify_expense_category(owner_id: int, category_id: int) -> None:
    cat = category_model.get_category_row(owner_id, category_id)
    if cat is None:
        raise NotFoundError("Category not found.")
    if bool(cat["is_archived"]):
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "category_id",
                    "code": "archived_category",
                    "message": "Archived categories cannot be assigned to new budgets.",
                }
            ],
        )
    if cat["type"] != "expense":
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "category_id",
                    "code": "category_type_mismatch",
                    "message": "Budgets can only be scoped to expense categories.",
                }
            ],
        )


def _enrich_budget(owner_id: int, budget: dict[str, Any]) -> dict[str, Any]:
    spent_minor = budget_model.fetch_spent_minor(
        owner_id, budget["month"], budget["category_id"]
    )
    amount_minor = int(budget["amount_minor"])
    remaining_minor = amount_minor - spent_minor
    currency = budget["currency"]

    utilisation = float(
        ((Decimal(spent_minor) / Decimal(amount_minor)) * Decimal(100)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    )
    is_over_budget = spent_minor > amount_minor
    thresholds = budget.get("alert_thresholds") or [80, 100]
    min_threshold = min(thresholds) if thresholds else 80

    if is_over_budget:
        status = "over_budget"
    elif utilisation >= min_threshold:
        status = "warning"
    else:
        status = "on_track"

    return {
        **budget,
        "amount": format_minor_to_decimal(amount_minor, currency),
        "spent_minor": spent_minor,
        "spent": format_minor_to_decimal(spent_minor, currency),
        "remaining_minor": remaining_minor,
        "remaining": format_minor_to_decimal(remaining_minor, currency),
        "utilisation": utilisation,
        "is_over_budget": is_over_budget,
        "status": status,
    }


def evaluate_budget_thresholds(
    owner_id: int, enriched_budget: dict[str, Any]
) -> list[dict[str, Any]]:
    """Create deduplicated threshold notifications for an active budget."""
    if enriched_budget.get("is_archived"):
        return []

    created_alerts: list[dict[str, Any]] = []
    utilisation = float(enriched_budget["utilisation"])
    thresholds = enriched_budget.get("alert_thresholds") or []

    for threshold in thresholds:
        if utilisation >= threshold:
            dedup_key = (
                f"budget:{enriched_budget['id']}:{enriched_budget['month']}:{threshold}"
            )
            is_over = threshold >= 100 and enriched_budget["is_over_budget"]
            title = (
                f"Budget exceeded: {enriched_budget['name']}"
                if is_over
                else f"Budget alert ({threshold}%): {enriched_budget['name']}"
            )
            message = (
                f"Spending reached {utilisation:.2f}% ({enriched_budget['spent']} / "
                f"{enriched_budget['amount']} {enriched_budget['currency']}) for "
                f"{enriched_budget['month']}."
            )
            notif = notification_service.create_system_notification(
                owner_id,
                notif_type="budget_threshold",
                title=title,
                message=message,
                related_table="budgets",
                related_id=enriched_budget["id"],
                dedup_key=dedup_key,
            )
            if notif is not None:
                created_alerts.append(notif)

    return created_alerts


def evaluate_budgets_for_transaction(
    owner_id: int, tx_date: str, category_id: int | None = None
) -> list[dict[str, Any]]:
    """Evaluate active budgets impacted by a transaction date (YYYY-MM-DD) & category."""
    month = str(tx_date)[:7]
    matching = budget_model.list_active_matching_budgets(
        owner_id, month, category_id=category_id
    )
    alerts: list[dict[str, Any]] = []
    for base in matching:
        enriched = _enrich_budget(owner_id, base)
        alerts.extend(evaluate_budget_thresholds(owner_id, enriched))
    return alerts


def list_budgets(owner_id: int, args: Any) -> dict[str, Any]:
    filters = validate_budget_list_query(args)
    rows = budget_model.list_budgets(
        owner_id,
        month=filters["month"],
        is_archived=filters["is_archived"],
    )
    items = [_enrich_budget(owner_id, row) for row in rows]
    return {"items": items}


def create_budget(owner_id: int, payload: Any) -> dict[str, Any]:
    currency = _get_user_currency(owner_id)
    validated = validate_create_budget_payload(payload, currency)
    if validated["category_id"] is not None:
        _verify_expense_category(owner_id, validated["category_id"])

    created = budget_model.create_budget(
        owner_id,
        name=validated["name"],
        amount_minor=validated["amount_minor"],
        currency=currency,
        month=validated["month"],
        category_id=validated["category_id"],
        alert_thresholds=validated["alert_thresholds"],
    )
    enriched = _enrich_budget(owner_id, created)
    evaluate_budget_thresholds(owner_id, enriched)
    return enriched


def get_budget(owner_id: int, raw_budget_id: str) -> dict[str, Any]:
    budget_id = parse_positive_int_id(raw_budget_id, "Budget")
    found = budget_model.get_by_id(owner_id, budget_id)
    if found is None:
        raise NotFoundError("Budget not found.")
    return _enrich_budget(owner_id, found)


def update_budget(
    owner_id: int, raw_budget_id: str, payload: Any
) -> dict[str, Any]:
    budget_id = parse_positive_int_id(raw_budget_id, "Budget")
    existing = budget_model.get_by_id(owner_id, budget_id)
    if existing is None:
        raise NotFoundError("Budget not found.")

    validated = validate_update_budget_payload(payload, existing["currency"])
    updated = budget_model.update_budget(owner_id, budget_id, validated)
    enriched = _enrich_budget(owner_id, updated)
    evaluate_budget_thresholds(owner_id, enriched)
    return enriched


def delete_budget(owner_id: int, raw_budget_id: str) -> None:
    budget_id = parse_positive_int_id(raw_budget_id, "Budget")
    budget_model.delete_budget(owner_id, budget_id)
