"""Savings goals CRUD, progress math, contributions, and goal alerts."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from app.errors import NotFoundError, UnauthorizedError, ValidationError
from app.models import goal_model, user_model
from app.services import notification_service
from app.utils.ids import parse_positive_int_id
from app.utils.money import format_minor_to_decimal
from app.validators.goal_validators import (
    validate_contribution_payload,
    validate_create_goal_payload,
    validate_goal_list_query,
    validate_update_goal_payload,
)


def _get_user_currency(owner_id: int) -> str:
    user = user_model.get_by_id(owner_id)
    if user is None:
        raise UnauthorizedError("Authentication required.")
    return str(user["currency"])


def _enrich_goal(goal: dict[str, Any]) -> dict[str, Any]:
    target_minor = int(goal["target_amount_minor"])
    saved_minor = int(goal["saved_amount_minor"])
    remaining_minor = max(0, target_minor - saved_minor)
    over_target_minor = max(0, saved_minor - target_minor)
    currency = goal["currency"]

    raw_progress = float(
        ((Decimal(saved_minor) / Decimal(target_minor)) * Decimal(100)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    )
    progress = min(raw_progress, 100.0)

    today = datetime.now(timezone.utc).date()
    target_dt = date.fromisoformat(goal["target_date"])
    days_remaining = (target_dt - today).days

    return {
        **goal,
        "target_amount": format_minor_to_decimal(target_minor, currency),
        "saved_amount": format_minor_to_decimal(saved_minor, currency),
        "remaining_minor": remaining_minor,
        "remaining": format_minor_to_decimal(remaining_minor, currency),
        "over_target_minor": over_target_minor,
        "over_target": format_minor_to_decimal(over_target_minor, currency),
        "progress": progress,
        "raw_progress": raw_progress,
        "is_completed": saved_minor >= target_minor or goal["status"] == "completed",
        "days_remaining": days_remaining,
    }


def _evaluate_goal_alerts(owner_id: int, enriched: dict[str, Any]) -> None:
    if enriched["status"] == "archived":
        return

    goal_id = enriched["id"]
    if enriched["saved_amount_minor"] >= enriched["target_amount_minor"]:
        notification_service.create_system_notification(
            owner_id,
            notif_type="goal_completed",
            title=f"Savings goal achieved: {enriched['title']}",
            message=(
                f"You saved {enriched['saved_amount']} {enriched['currency']} "
                f"toward your {enriched['target_amount']} goal."
            ),
            related_table="savings_goals",
            related_id=goal_id,
            dedup_key=f"goal:{goal_id}:completed",
        )
        return

    days_remaining = int(enriched["days_remaining"])
    if enriched["status"] == "active" and 0 <= days_remaining <= 7:
        notification_service.create_system_notification(
            owner_id,
            notif_type="goal_due",
            title=f"Goal deadline approaching: {enriched['title']}",
            message=(
                f"Target date {enriched['target_date']} is in {days_remaining} "
                f"{'day' if days_remaining == 1 else 'days'} "
                f"({enriched['remaining']} {enriched['currency']} remaining)."
            ),
            related_table="savings_goals",
            related_id=goal_id,
            dedup_key=f"goal:{goal_id}:due:{enriched['target_date']}",
        )


def list_goals(owner_id: int, args: Any) -> dict[str, Any]:
    filters = validate_goal_list_query(args)
    rows, total_items = goal_model.list_goals(
        owner_id,
        status=filters["status"],
        page=filters["page"],
        page_size=filters["page_size"],
    )
    items = []
    for row in rows:
        enriched = _enrich_goal(row)
        _evaluate_goal_alerts(owner_id, enriched)
        items.append(enriched)

    from app.utils.response import pagination_meta

    return {
        "items": items,
        "meta": pagination_meta(filters["page"], filters["page_size"], total_items),
    }


def create_goal(owner_id: int, payload: Any) -> dict[str, Any]:
    currency = _get_user_currency(owner_id)
    cleaned = validate_create_goal_payload(payload, currency)
    created = goal_model.create_goal(
        owner_id,
        title=cleaned["title"],
        target_amount_minor=cleaned["target_amount_minor"],
        currency=currency,
        target_date=cleaned["target_date"],
        description=cleaned["description"],
    )
    enriched = _enrich_goal(created)
    _evaluate_goal_alerts(owner_id, enriched)
    return enriched


def get_goal(owner_id: int, raw_goal_id: str) -> dict[str, Any]:
    goal_id = parse_positive_int_id(raw_goal_id, "Savings goal")
    found = goal_model.get_by_id(owner_id, goal_id)
    if found is None:
        raise NotFoundError("Savings goal not found.")
    enriched = _enrich_goal(found)
    contributions = goal_model.list_contributions(
        owner_id, goal_id, enriched["currency"]
    )
    return {"goal": enriched, "contributions": contributions}


def update_goal(owner_id: int, raw_goal_id: str, payload: Any) -> dict[str, Any]:
    goal_id = parse_positive_int_id(raw_goal_id, "Savings goal")
    existing = goal_model.get_by_id(owner_id, goal_id)
    if existing is None:
        raise NotFoundError("Savings goal not found.")

    updates = validate_update_goal_payload(payload, existing["currency"])
    if (
        "target_amount_minor" in updates
        and "status" not in updates
        and existing["status"] != "archived"
    ):
        if existing["saved_amount_minor"] >= updates["target_amount_minor"]:
            updates["status"] = "completed"
        elif existing["status"] == "completed":
            updates["status"] = "active"

    updated = goal_model.update_goal(owner_id, goal_id, updates)
    enriched = _enrich_goal(updated)
    _evaluate_goal_alerts(owner_id, enriched)
    return enriched


def add_contribution(
    owner_id: int, raw_goal_id: str, payload: Any
) -> dict[str, Any]:
    goal_id = parse_positive_int_id(raw_goal_id, "Savings goal")
    existing = goal_model.get_by_id(owner_id, goal_id)
    if existing is None:
        raise NotFoundError("Savings goal not found.")

    if existing["status"] == "archived":
        raise ValidationError(
            "Validation failed.",
            errors=[
                {
                    "field": "status",
                    "code": "archived_goal",
                    "message": "Restore archived goal before adding contributions.",
                }
            ],
        )

    cleaned = validate_contribution_payload(payload, existing["currency"])
    current_saved = int(existing["saved_amount_minor"])
    delta = int(cleaned["amount_minor"])

    if cleaned["type"] == "withdrawal":
        if delta > current_saved:
            raise ValidationError(
                "Validation failed.",
                errors=[
                    {
                        "field": "amount",
                        "code": "insufficient_saved_balance",
                        "message": "Withdrawal amount cannot exceed saved goal balance.",
                    }
                ],
            )
        new_saved = current_saved - delta
    else:
        new_saved = current_saved + delta

    if new_saved >= int(existing["target_amount_minor"]):
        new_status = "completed"
    else:
        new_status = "active"

    updated_goal, contribution = goal_model.add_contribution(
        owner_id,
        goal_id,
        contrib_type=cleaned["type"],
        amount_minor=delta,
        contrib_date=cleaned["date"],
        note=cleaned["note"],
        new_saved_minor=new_saved,
        new_status=new_status,
        currency=existing["currency"],
    )
    enriched = _enrich_goal(updated_goal)
    _evaluate_goal_alerts(owner_id, enriched)
    return {"goal": enriched, "contribution": contribution}


def delete_goal(owner_id: int, raw_goal_id: str) -> None:
    goal_id = parse_positive_int_id(raw_goal_id, "Savings goal")
    goal_model.delete_goal(owner_id, goal_id)
